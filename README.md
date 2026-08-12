# शाम सात बजे

A website that plays Bollywood songs from 2007 to 2016 inside a drawing of a
living room, on a television, at 240p, because that is obviously the correct
resolution for music.

You cannot choose the songs. There is a skip button, which I lost an argument
about.

---

## What it actually is

An always-on music channel. You open it, a song is already playing, a CRT in the
corner of a middle-class Indian living room shows the video, and the room's
lighting matches whatever time it currently is in India. Every visitor gets
their own shuffled running order out of 494 songs, which is about 38 hours of
rotation before it repeats.

Optionally it cuts to *Bade Chote* clips every fourth song, because a music
channel that never breaks for its own idents is not a music channel, it is a
playlist with delusions.

## The stack

| Thing | Choice | Why |
|---|---|---|
| Framework | Next.js 16, App Router | It is 2026 |
| Language | TypeScript | Caught four real bugs before the browser did |
| Styling | Tailwind v4 | No config file, which is the entire pitch |
| Audio + video | YouTube IFrame API | The only free, licensed way to stream full songs to someone who has not logged into anything |
| Fonts | Outfit, Baloo 2, JetBrains Mono via `next/font` | Devanagari support and tabular digits, respectively |
| Icons | Phosphor | Drawn by someone with taste, unlike my SVG attempt |
| Hosting | Vercel | It is a Next.js app, let us not be interesting about this |
| Analytics | ~180 lines and two `Map`s | See below, it is a whole thing |
| Database | None | Correct |

### Notable absence of a database

There is no database. There is no auth. There is no backend beyond one API route
that counts to small numbers. The entire playlist is a JSON file committed to
the repo, which means the build works in CI without running a single scraper,
which means deploys take forty seconds.

## How the interesting parts work

### The schedule

`lib/schedule.ts` is the only file with real logic in it. Given a slot number it
returns what plays, walking a shuffled deck and inserting break clips at every
fourth position (the song index skips the slots the breaks occupy, otherwise
every break quietly eats a song).

Position advances from elapsed time rather than a timer, so a throttled
background tab catches up instead of drifting behind. There is one test,
`npm test`, which fires 20,000 random probes at the clock plus the boundary,
loop and negative-time cases. It has caught things.

### The room

Four illustrations of the same room at different times of day, cross-faded on
the clock in India. Morning 5–11, afternoon 11–17, evening 17–20, night
otherwise. All four are preloaded so the light changes without a flash of blank
wall.

The television screen is positioned as a **percentage of the artwork**, which is
why the room is a fixed-aspect box instead of `object-cover`: if the image could
crop independently of its overlay, the video would slide off the TV and play on
the wall. There is also a wall clock in the artwork with no hands, so the site
draws hands on it, squashed to 0.743 horizontally because that wall recedes and
a circle drawn on it is an ellipse.

### The television

The video is scaled to 1.45× and clipped to a rounded box, because a 16:9 video
in a 4:3 tube letterboxes and black bars inside a painted television look like a
bug rather than a choice. Over it: scanlines on `multiply`, an RGB shadow mask
on `screen`, a radial falloff so the glass reads as curved, and one sweep of
reflection. The first version of the mask moiréd into a visible grid at 107px
wide, which was educational.

Quality is pinned to `small` (240p) and re-asserted whenever playback starts,
because YouTube helpfully upgrades it once it measures your connection.

### The listener count

Real. Every open tab heartbeats an API route, which forgets anything it has not
heard from in 20 seconds and answers with the size of the map. Closing a tab
sends a `pagehide` beacon so the number drops immediately.

Several sites in this genre ship a `Math.random()` walk dressed up as a listener
count. One well-known one has "31 online" that drifts between 14 and 58 and has
never counted anybody. This one counts tabs.

### The favicon

A CD that spins in the tab, but only while sound is actually coming out, so the
icon is a status light. It is drawn to a canvas and re-encoded twelve times a
second, because animated GIF favicons only ever worked in Firefox and this was
somehow the reasonable option.

## Scripts

```bash
npm run dev        # localhost:3000
npm run playlist   # rebuild data/tracks.json from ten Spotify playlists
npm run idents     # rebuild data/idents.json from the Bade Chote playlist
npm test           # 20k probes at the schedule clock
npm run build
```

`npm run playlist` reads ten public Spotify playlists for titles, artists and
durations, merges and deduplicates them into 518 unique songs, then matches each
one to a playable YouTube video. Matching requires the duration to agree within
18 seconds **and** the upload's title to carry at least 60% of the song title's
words, because an earlier version confidently resolved "Aadha Ishq" to a
completely different song and nobody noticed for two days.

YouTube starts serving empty search pages after roughly a dozen rapid queries,
so resolution is slow and every hit is written to disk immediately. If it gets
throttled, run it again; it continues where it stopped. 494 of 518 songs
resolved. The 24 that did not are mostly remixes and alternate cuts, which the
matcher rejects on purpose.

## Environment

```bash
NEXT_PUBLIC_SITE_URL=https://your-domain
```

That is the whole list. Set it before deploying or your sitemap, canonical tags
and OpenGraph cards will all confidently advertise a domain you do not own.

## Analytics

Live at `/analytics`. No login, because I was asked to remove it. It is unlisted,
`noindex`ed and disallowed in `robots.txt`, which is not the same as protected,
so nothing goes on that page that you would not publish.

It shows uptime, live listeners, peak concurrent, unique visitors, sessions,
average, median and longest session length. All derived from the presence
heartbeat that was already running. No IPs, no user agents, no referrers, no
third-party script, no cookie banner, because there is nothing to consent to.

The counters live in memory, so they reset on every deploy and each serverless
instance only sees its own traffic. This is documented on the page itself rather
than quietly producing wrong numbers.

## Things that are honestly a bit wrong

- **The analytics reset on every deploy.** In-memory. Moving to Redis is a
  storage change, not a rewrite, and I wrote it that way on purpose.
- **The listener count undercounts at scale.** Same reason: each instance counts
  only its own tabs. Accurate while quiet, understated when busy.
- **Autoplay with sound is a coin flip.** The page asks for it, and the browser
  grants it only if you have engaged with the site before. If refused, it falls
  back to muted and unmutes on your first click anywhere. There is no way around
  this and anyone claiming otherwise is testing on a warm profile.
- **The `.in` domain and the era it references.** The channel this is nostalgic
  for is a live trademark. The site uses none of their branding, says so in the
  footer, and deliberately keeps the mark out of the domain. Not legal advice,
  visibly not written by a lawyer.

## Licence and the obvious disclaimer

Audio streams from YouTube and is served by YouTube. All songs belong to their
rights holders. This is an independent, non-commercial fan project, not
affiliated with or endorsed by any broadcaster, record label or music channel.

The room illustrations were generated for this project. The code is mine. The
songs are emphatically not.
