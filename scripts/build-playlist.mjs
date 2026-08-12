/**
 * Builds data/tracks.json from a public Spotify playlist.
 *
 * Spotify is the source of truth for what is on the channel and how it is
 * spelled: its embed page ships the full track list as JSON, with clean titles,
 * credited artists and exact durations. No key, no OAuth.
 *
 * Spotify cannot stream to an anonymous listener, so each track is then matched
 * to a YouTube video, which is what actually plays. Matching is by title plus
 * artist, confirmed against the Spotify duration, so a wrong-song match has to
 * get past a length check first.
 *
 * Run: npm run playlist
 */
import { writeFile, mkdir, readFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";

/*
 * The rotation is the union of several public playlists of the same era. They
 * overlap heavily, which is fine: tracks are keyed by title and artist, so a
 * song sitting on six of them still airs once.
 */
const PLAYLISTS = (process.env.PLAYLIST_IDS || "")
  .split(",")
  .map((id) => id.trim())
  .filter(Boolean);

if (!PLAYLISTS.length) {
  PLAYLISTS.push(
    "4QI64j1F9mrrulW8P9yYSg", // 9XM-Bollywood Era 2007-2016
    "5lb6xMm1GRIboTrLpeDKiT", // 2000s-10s 9XM Vibes
    "59Zk2pAt59NfV9kbOKccfz", // 9XM Nostalgic Bangers
    "4QRC2NB7mJnR0VY2CCAlcz", // Bade chote ki 9XM playlist
    "4GMOV6KkfcDlBIseaRVUOk", // 90's MTV Hindi Mix
    "6GOzzb1BXSOKHS60qyGePS", // 9XM Evening Vibes
    "29Qdgd5rAztPmO2Ng2hTUN", // 2000-2010 Morning Fresh
    "6EiVxT0ZLK9vnLL0kpcsUw", // 9XM School Mornings
    "5LyCVjvjo6BguhOYyJubB9", // Nostalgia 9XM
    "2Kj5NUtVetggUDHPIGC9U7", // Nostalgic Bollywood Songs 2000-2010
  );
}
const OUT_URL = new URL("../data/tracks.json", import.meta.url);
const CACHE_URL = new URL("../data/youtube-matches.json", import.meta.url);

/*
 * YouTube starts serving empty search pages after roughly a dozen rapid
 * queries. Resolution is therefore slow, incremental and cached to disk after
 * every hit: a throttled run loses nothing, and re-running picks up where it
 * stopped until the whole playlist is resolved.
 */
const SEARCH_DELAY_MS = 2_500;
const THROTTLE_BACKOFF_MS = 60_000;

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Safari/537.36";

/** A YouTube upload within this many seconds of Spotify's duration is the song. */
const DURATION_TOLERANCE = 18;

/** Uploads that are the right song but the wrong thing to broadcast. */
const REJECT =
  /\b(cover|karaoke|instrumental|reverb|slowed|8d|nightcore|remix|remake|edit|mashup|medley|lyrics video|tutorial|reaction|unplugged|live at|concert|dj\s)\b/i;

/** Latin letters only, for comparing a song title against an upload's title. */
const norm = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * Does this upload look like the song we asked for?
 *
 * Search rank plus a duration match still picks the wrong song sometimes: it
 * once resolved "Aadha Ishq" to "Ishq Hua", which is how a listener ends up
 * reading one title while hearing another. So the upload's title has to carry
 * most of the words of the song title too.
 *
 * Many of these uploads are titled in Devanagari, which cannot be compared
 * against a Latin-transliterated Spotify title at all. Those are allowed
 * through on duration and rank rather than being thrown away, because the
 * alternative is discarding the correct video for most of the catalogue.
 */
function titleAgrees(songTitle, uploadTitle) {
  const latin = uploadTitle.replace(/[^\p{Script=Latin}0-9\s]/gu, " ").trim();
  if (norm(latin).length < 6) return true; // not Latin enough to judge

  const haystack = norm(latin);
  const words = songTitle
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2);
  if (!words.length) return true;

  const hits = words.filter((w) => haystack.includes(norm(w))).length;
  return hits / words.length >= 0.6;
}

async function get(url) {
  const res = await fetch(url, {
    headers: { "user-agent": UA, "accept-language": "en-IN,en;q=0.9" },
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res;
}

async function readJson(url, fallback) {
  try {
    return JSON.parse(await readFile(url, "utf8"));
  } catch {
    return fallback;
  }
}

/** The embed page carries the whole playlist in its __NEXT_DATA__ blob. */
async function readSpotifyPlaylist(id) {
  const html = await (await get(`https://open.spotify.com/embed/playlist/${id}`)).text();
  const match = html.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s);
  if (!match) throw new Error("Spotify embed markup changed: no __NEXT_DATA__");

  const entity = JSON.parse(match[1]).props.pageProps.state.data.entity;
  const tracks = (entity.trackList ?? []).map((t) => ({
    title: t.title,
    // Spotify lists composer, singers and lyricist together; the first two
    // names are the credit a listener recognises.
    artist: (t.subtitle ?? "").split(",").slice(0, 2).join(",").trim(),
    seconds: Math.round((t.duration ?? 0) / 1000),
  }));

  return {
    name: entity.name ?? "Playlist",
    cover: entity.coverArt?.sources?.at(-1)?.url,
    tracks: tracks.filter((t) => t.title && t.seconds > 30),
  };
}

const parseDuration = (text) =>
  text
    .split(":")
    .map(Number)
    .reduce((total, part) => total * 60 + part, 0);

/**
 * Scrape one YouTube search page and return the candidate uploads with the
 * fields needed to judge them. The search results markup nests each video in a
 * videoRenderer object; the fields wanted are always within a short window of
 * the id, so a bounded slice avoids a full JSON parse of the page.
 */
function parseSearchResults(html) {
  const out = [];
  for (const match of html.matchAll(/"videoRenderer":\{"videoId":"([\w-]{11})"/g)) {
    const window = html.slice(match.index, match.index + 2500);
    const title = window.match(/"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/)?.[1];
    // lengthText wraps an accessibility object, so this cannot be brace-bounded.
    const length = window.match(/"lengthText":\{.*?"simpleText":"([\d:]+)"/s)?.[1];
    const channel = window.match(/"ownerText":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/)?.[1];
    if (!title || !length) continue;

    out.push({
      id: match[1],
      title: JSON.parse(`"${title}"`),
      channel: channel ? JSON.parse(`"${channel}"`) : "",
      seconds: parseDuration(length),
    });
  }
  return out;
}

async function findVideo(track, taken) {
  const query = `${track.title} ${track.artist} song`;
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=EgIQAQ%3D%3D`;

  let candidates = [];
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      candidates = parseSearchResults(await (await get(url)).text());
    } catch {
      candidates = [];
    }
    // No candidates at all means a throttled or empty page rather than a
    // genuinely unfindable song, so wait it out before believing the result.
    if (candidates.length) break;
    if (attempt < 2) await sleep(THROTTLE_BACKOFF_MS);
  }
  if (!candidates.length) return null;

  /*
   * The site's whole surface is the video's own still, so an upload without a
   * real maxres thumbnail is unusable however well its title matches: YouTube
   * serves a grey placeholder for those, and the page becomes a grey rectangle.
   */
  const hasRealStill = async (id) => {
    try {
      const res = await fetch(`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`, {
        method: "HEAD",
        signal: AbortSignal.timeout(12_000),
      });
      return res.ok;
    } catch {
      return false;
    }
  };

  const usable = candidates.filter(
    (c) =>
      Math.abs(c.seconds - track.seconds) <= DURATION_TOLERANCE &&
      !REJECT.test(c.title) &&
      titleAgrees(track.title, c.title) &&
      // Two songs resolving to one upload would make the schedule play the
      // same video twice and desync the running order against its durations.
      !taken.has(c.id),
  );
  // Search rank is already a strong signal; duration is the guard against it.
  for (const candidate of usable.slice(0, 5)) {
    if (await hasRealStill(candidate.id)) return candidate;
  }
  return null;
}

async function main() {
  const merged = new Map();
  const sources = [];

  for (const id of PLAYLISTS) {
    try {
      const source = await readSpotifyPlaylist(id);
      sources.push({ id, name: source.name, count: source.tracks.length });
      for (const track of source.tracks) {
        const key = `${norm(track.title)}|${norm(track.artist)}`;
        if (!merged.has(key)) merged.set(key, track);
      }
      console.log(`  ${String(source.tracks.length).padStart(4)}  ${source.name}`);
    } catch (err) {
      console.warn(`  skip ${id}: ${err.message}`);
    }
    await sleep(300);
  }

  const playlist = { name: `${sources.length} playlists`, tracks: [...merged.values()] };
  console.log(`\n${playlist.tracks.length} unique tracks across ${sources.length} playlists\n`);

  // Video ids never change, so a resolved track is never looked up twice.
  const cache = await readJson(CACHE_URL, {});
  const key = (t) => `${t.title}|${t.artist}`;

  const resolved = [];
  const missing = [];
  const taken = new Set();

  for (const [i, track] of playlist.tracks.entries()) {
    const cached = cache[key(track)];
    if (cached?.id && !taken.has(cached.id)) {
      taken.add(cached.id);
      resolved.push({
        ...track,
        id: cached.id,
        youtubeTitle: cached.youtubeTitle,
        seconds: cached.seconds ?? track.seconds,
      });
      continue;
    }

    const video = await findVideo(track, taken);
    if (video) {
      taken.add(video.id);
      // The upload's own length, not Spotify's, is what the page must schedule
      // against: they differ by seconds, and that gap is exactly when the title
      // on screen stops matching the audio.
      cache[key(track)] = { id: video.id, youtubeTitle: video.title, seconds: video.seconds };
      // Persist immediately: the next throttle must not cost this lookup.
      await writeFile(CACHE_URL, JSON.stringify(cache, null, 2) + "\n");
      resolved.push({ ...track, id: video.id, youtubeTitle: video.title, seconds: video.seconds });
      console.log(`  ${String(i + 1).padStart(3)} ${track.title} -> ${video.id}`);
    } else {
      missing.push(track.title);
      console.warn(`  ${String(i + 1).padStart(3)} ${track.title} -> no match`);
    }
    await sleep(SEARCH_DELAY_MS);
  }

  if (resolved.length < playlist.tracks.length * 0.6) {
    throw new Error(
      `only matched ${resolved.length}/${playlist.tracks.length}; matches so far are cached in ` +
        `data/youtube-matches.json, so re-run to continue rather than starting over`,
    );
  }

  await mkdir(new URL("../data/", import.meta.url), { recursive: true });
  await writeFile(
    OUT_URL,
    JSON.stringify(
      {
        builtAt: new Date().toISOString(),
        source: { playlists: sources, name: playlist.name },
        tracks: resolved,
      },
      null,
      2,
    ) + "\n",
  );

  const total = resolved.reduce((s, t) => s + t.seconds, 0);
  console.log(
    `\n${resolved.length}/${playlist.tracks.length} playable, ${Math.floor(total / 3600)}h ${Math.round(
      (total % 3600) / 60,
    )}m of airtime -> data/tracks.json`,
  );
  if (missing.length) console.log(`unmatched: ${missing.join(", ")}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
