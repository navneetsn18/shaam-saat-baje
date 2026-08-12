export const SITE = {
  // Named for when you actually watched this stuff: home from school, TV on,
  // before anyone else wanted the remote. No broadcaster's mark anywhere.
  name: "Shaam Saat Baje",
  nameHindi: "शाम सात बजे",
  years: "2007-2016",
  tagline: "Ghar aake TV chala dena.",
  /** What the browser tab says. Kept separate from `name`, which still
   *  carries the site identity in the footer, JSON-LD and OpenGraph. */
  tabTitle: "Bakwas Band Kar",
  description:
    "The Hindi music television of 2007 to 2016, playing again. Bollywood hits shuffled into an endless evening, in a room that looks like the one you watched them in.",
  // `||` on purpose: an env var that is present but empty must fall back too,
  // otherwise metadataBase gets "" and the whole build fails on new URL("").
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://shaamsaatbaje.in",
  spotifyPlaylist: "https://open.spotify.com/playlist/4QI64j1F9mrrulW8P9yYSg",
  locale: "en_IN",
} as const;
