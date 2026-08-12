import type { Metadata } from "next";
import { Channel } from "@/components/channel";
import { SITE } from "@/lib/site";
import { TRACKS, PLAYLIST } from "@/lib/schedule";
import { phaseAt } from "@/lib/daylight";
import { FAQ } from "@/app/songs/page";

// The page below the picture is the same for everyone; the shuffle happens in
// the browser, so this can be cached hard.
export const revalidate = 3600;

export const metadata: Metadata = {
  title: `${SITE.name} - Bollywood hits of ${SITE.years}, playing now`,
  description: `${TRACKS.length} Bollywood songs from ${SITE.years}, shuffled into a non-stop evening and played in a room that looks like the one you watched them in. No account, no queue.`,
};

/** ISO 8601 duration, which is what schema.org expects. */
function isoDuration(seconds: number) {
  return `PT${Math.floor(seconds / 60)}M${seconds % 60}S`;
}

export default function Page() {
  // The first client render has to match this HTML, so the shuffle waits for
  // hydration and the server just needs a stable starting instant.
  // eslint-disable-next-line react-hooks/purity
  const serverNow = Date.now();
  const initialPhase = phaseAt();

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE.url}/#website`,
        url: SITE.url,
        name: SITE.name,
        description: SITE.description,
        inLanguage: ["en-IN", "hi-IN"],
      },
      {
        "@type": "RadioChannel",
        "@id": `${SITE.url}/#channel`,
        name: SITE.name,
        description: SITE.description,
        broadcastServiceTier: "Free",
        inLanguage: "hi-IN",
        genre: ["Bollywood", "Hindi film music", "Indipop"],
      },
      {
        "@type": "MusicPlaylist",
        "@id": `${SITE.url}/#playlist`,
        name: PLAYLIST?.name ?? `${SITE.name} rotation`,
        numTracks: TRACKS.length,
        // The full rotation, so every song title is indexable text on the page.
        track: TRACKS.map((t) => ({
          "@type": "MusicRecording",
          name: t.title,
          byArtist: { "@type": "MusicGroup", name: t.artist },
          duration: isoDuration(t.seconds),
        })),
      },
      {
        "@type": "FAQPage",
        "@id": `${SITE.url}/#faq`,
        mainEntity: FAQ.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: { "@type": "Answer", text: item.answer },
        })),
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <Channel serverNow={serverNow} initialPhase={initialPhase} />

    </>
  );
}
