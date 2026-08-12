"use client";

import { useEffect, useState } from "react";
import { SITE } from "@/lib/site";

/**
 * The line in the corner, cycling through the small things a kid growing up in
 * India in the nineties and two-thousands would recognise. It sits where a
 * channel would put its logo, and it is the only place on the page that says
 * what this is actually about.
 *
 * Deliberately ordinary nouns rather than brand names: the afternoon nap under
 * a fan is everyone's, a product is somebody's.
 */
const MEMORIES = [
  "रविवार सुबह का कार्टून",
  "गली में क्रिकेट",
  "गर्मी की छुट्टियाँ",
  "नानी के घर का आँगन",
  "कैसेट पेंसिल से घुमाना",
  "स्कूल का टिफ़िन",
  "बिजली जाने वाली शामें",
  "छत पर सोना",
  "साइकिल की घंटी",
  "होमवर्क से पहले टीवी",
  "बारिश में कागज़ की नाव",
  "पंखे के नीचे दोपहर",
  "मोहल्ले की दुकान",
  "रविवार की फ़िल्म",
  "स्कूल के बाद का शो",
  "चाय के साथ बिस्किट",
  "इमली और चूरन",
  "दोपहर की नींद",
  "वीडियो गेम की दुकान",
  "बस्ते में छिपी कॉमिक",
] as const;

const HOLD_MS = 6_000;

export function Nostalgia() {
  // Starts at zero so the server's HTML and the first client render agree; the
  // interval takes over from there.
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(
      () => setIndex((i) => (i + 1) % MEMORIES.length),
      HOLD_MS,
    );
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="absolute bottom-6 left-5 z-20 max-w-[min(70vw,22rem)] leading-none sm:bottom-8 sm:left-7">
      <p
        key={index}
        className="animate-rise font-display text-lg font-semibold text-white/90 drop-shadow-[0_2px_14px_rgba(0,0,0,0.95)] sm:text-xl"
        aria-live="polite"
      >
        {MEMORIES[index]}
      </p>
      <p className="mt-2 text-[11px] tracking-[0.16em] text-white/45 drop-shadow-[0_2px_14px_rgba(0,0,0,0.95)]">
        {SITE.nameHindi} · {SITE.years}
      </p>
    </div>
  );
}
