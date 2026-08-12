import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import { SITE } from "@/lib/site";
import { TRACKS, TOTAL_SECONDS } from "@/lib/schedule";

const hours = Math.round(TOTAL_SECONDS / 3600);

export const metadata: Metadata = {
  title: `All ${TRACKS.length} songs`,
  description: `The full rotation behind ${SITE.name}: ${TRACKS.length} Bollywood songs from ${SITE.years}, about ${hours} hours of music.`,
  alternates: { canonical: "/songs" },
};

/**
 * The reading half of the site. It lives on its own route so the channel page
 * can be nothing but the channel, while every song title stays crawlable text
 * at a real URL rather than being hidden on the page it was cut from.
 */
export default function SongsPage() {
  return (
    <main className="mx-auto max-w-6xl px-5 pb-32 pt-16 sm:px-8 sm:pt-24">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm text-ink-dim transition hover:text-ink"
      >
        <ArrowLeft size={15} weight="bold" />
        Back to the channel
      </Link>

      <header className="mt-12 max-w-[60ch]">
        <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          The songs that were on when you got home, {SITE.years}
        </h1>
        <p className="mt-6 text-base leading-relaxed text-ink-dim">
          {SITE.name} plays the Hindi film music that ran on Indian music television between{" "}
          {SITE.years}. Every visit deals its own shuffled running order, so it never opens on the
          same song twice, and it keeps going on its own until you close the tab.
        </p>
        <p className="mt-4 text-base leading-relaxed text-ink-dim">
          There are {TRACKS.length} songs in the rotation, about {hours} hours of music, and no
          account, queue, or sign-in anywhere in it.
        </p>
      </header>

      <section className="mt-16" aria-labelledby="rotation">
        <h2 id="rotation" className="text-xl font-semibold tracking-tight text-ink">
          All {TRACKS.length} songs
        </h2>
        <ol className="mt-6 grid gap-x-10 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
          {TRACKS.map((track, i) => (
            <li key={track.id} className="flex items-baseline gap-3 py-1.5 text-sm">
              <span className="w-7 shrink-0 font-mono text-[11px] tabular-nums text-ink-dim/50">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="min-w-0">
                <span className="text-ink">{track.title}</span>
                <span className="text-ink-dim"> · {track.artist}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-20 max-w-[62ch]" aria-labelledby="faq">
        <h2 id="faq" className="text-xl font-semibold tracking-tight text-ink">
          Questions
        </h2>
        <dl className="mt-6 space-y-7">
          {FAQ.map((item) => (
            <div key={item.question}>
              <dt className="text-sm font-medium text-ink">{item.question}</dt>
              <dd className="mt-2 text-sm leading-relaxed text-ink-dim">{item.answer}</dd>
            </div>
          ))}
        </dl>
      </section>

      <footer className="mt-20 border-t border-ink/10 pt-8 text-xs leading-relaxed text-ink-dim/80">
        <p>
          Audio streams from YouTube and is served by YouTube. All songs belong to their rights
          holders. This is an independent fan project. It is not affiliated with, endorsed by, or
          connected to any broadcaster, record label, or music channel, and it uses none of their
          names, logos, artwork, or branding.
        </p>
      </footer>
    </main>
  );
}

export const FAQ = [
  {
    question: "How is the running order decided?",
    answer:
      "Every visit shuffles the whole rotation into a fresh order, so two people opening it at the same moment hear different songs and you do not get the same opening track twice. Previous and next move through your own shuffled deck.",
  },
  {
    question: "Does it start playing on its own?",
    answer:
      "Yes, muted, because no browser allows a page to start audible sound without a gesture first. The first time you click, tap, scroll or press a key anywhere on the page, the sound comes on.",
  },
  {
    question: "Does it cost anything, or need an account?",
    answer:
      "Neither. There is no sign-in and nothing is stored about you. The count at the top is a live count of tabs open right now, not a stored or invented number.",
  },
  {
    question: "Where does the music come from?",
    answer:
      "The running order comes from a public Spotify playlist of Bollywood hits from 2007 to 2016. Song titles, artists and durations are Spotify's; playback happens through YouTube's own player, which is what makes it free to listen to without an account.",
  },
] as const;
