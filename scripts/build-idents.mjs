/**
 * Builds data/idents.json: the short clips that play between songs, the way a
 * music channel cuts to its own idents rather than running music end to end.
 *
 * Source is a public YouTube playlist, read through Invidious for the per-video
 * durations. Durations matter for the same reason they do for songs: the
 * running order advances on elapsed time, so a wrong length desyncs everything
 * after it.
 *
 * Run: npm run idents
 */
import { writeFile, mkdir } from "node:fs/promises";

const PLAYLIST_ID = process.env.IDENT_PLAYLIST_ID || "PLSwhViPM4FQPu0jZvYnjB4aFwgYDfikO7";
const OUT_URL = new URL("../data/idents.json", import.meta.url);

const INVIDIOUS = [
  "https://inv.nadeko.net",
  "https://invidious.tiekoetter.com",
  "https://invidious.f5.si",
  "https://yt.chocolatemoo53.com",
];

/** A break should feel like a break, not a second song. */
const MAX_SECONDS = 120;
const MIN_SECONDS = 8;

/**
 * These clips are titled for search, not for reading: the same joke carries a
 * tail of hashtags and campaign names. Keep the part before the first divider
 * and drop the rest.
 */
function cleanTitle(raw) {
  const head = raw.split(/\s*[|#]\s*/)[0].trim();
  return (head || raw).slice(0, 60);
}

async function readPlaylist(id) {
  for (const host of INVIDIOUS) {
    try {
      const res = await fetch(`${host}/api/v1/playlists/${id}`, {
        headers: { "user-agent": "Mozilla/5.0" },
        signal: AbortSignal.timeout(25_000),
      });
      if (!res.ok) continue;
      const json = await res.json();
      if (json?.videos?.length) return json;
    } catch {
      // try the next instance
    }
  }
  return null;
}

const playlist = await readPlaylist(PLAYLIST_ID);
if (!playlist) {
  console.error("no Invidious instance served the playlist");
  process.exit(1);
}

const seen = new Set();
const idents = [];
for (const video of playlist.videos) {
  const seconds = Number(video.lengthSeconds) || 0;
  if (seconds < MIN_SECONDS || seconds > MAX_SECONDS) continue;
  if (seen.has(video.videoId)) continue;
  seen.add(video.videoId);
  idents.push({ id: video.videoId, title: cleanTitle(video.title), seconds });
}

if (idents.length < 5) {
  console.error(`only ${idents.length} usable clips; refusing to write`);
  process.exit(1);
}

await mkdir(new URL("../data/", import.meta.url), { recursive: true });
await writeFile(
  OUT_URL,
  JSON.stringify(
    { builtAt: new Date().toISOString(), source: { playlistId: PLAYLIST_ID, name: playlist.title }, idents },
    null,
    2,
  ) + "\n",
);

const total = idents.reduce((s, i) => s + i.seconds, 0);
console.log(`${idents.length} clips, ${Math.round(total / 60)}m total -> data/idents.json`);
