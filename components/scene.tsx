"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { WallClock } from "@/components/wall-clock";
import {
  PHASES,
  ROOM_ASPECT,
  SCREEN,
  SCREEN_GLOW,
  phaseAt,
  type Phase,
} from "@/lib/daylight";

/**
 * The room, sized like a cover image.
 *
 * It is a fixed-aspect box rather than `object-cover` because the television is
 * part of the painting: the video mounted inside it is positioned as a
 * percentage of the artwork, so if the image could crop independently of its
 * overlay the picture would slide off the set.
 * `width: max(100vw, aspect * 100dvh)` keeps the box at least as wide as the
 * viewport and always tall enough to fill it.
 */
export function Scene({
  initialPhase,
  activePhase,
  children,
}: {
  initialPhase: Phase;
  /** Forces a phase, for previewing the four times of day. */
  activePhase?: Phase;
  children?: React.ReactNode;
}) {
  // Starts from the server's reading so the first client render matches, then
  // follows the clock. A cached page can be one phase behind; this corrects it
  // within the minute.
  const [phase, setPhase] = useState<Phase>(initialPhase);

  useEffect(() => {
    if (activePhase) return;
    const tick = () => setPhase(phaseAt());
    tick();
    const timer = window.setInterval(tick, 60_000);
    return () => window.clearInterval(timer);
  }, [activePhase]);

  const current = activePhase ?? phase;

  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden bg-stage">
      <div
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{
          width: `max(100vw, ${ROOM_ASPECT * 100}dvh)`,
          aspectRatio: `${ROOM_ASPECT}`,
        }}
      >
        {/* All four are mounted and cross-faded, so the room changes light
            without a flash of empty wall while the next one downloads. */}
        {PHASES.map((name) => (
          <Image
            key={name}
            src={`/room/${name}.webp`}
            alt=""
            fill
            priority={name === initialPhase}
            sizes="100vw"
            /* Already sized and compressed at build time, so Next's optimizer
               would only re-encode them and add a cache layer that makes
               swapping artwork surprisingly hard to verify. */
            unoptimized
            className="object-fill transition-opacity duration-[1400ms] ease-out"
            style={{ opacity: name === current ? 1 : 0 }}
          />
        ))}

        <WallClock />

        {/* The set's own light, spilling back into the room. */}
        <div
          className="pointer-events-none absolute transition-opacity duration-[1400ms]"
          style={{
            left: `${SCREEN.left - 9}%`,
            top: `${SCREEN.top - 13}%`,
            width: `${SCREEN.width + 18}%`,
            height: `${SCREEN.height + 26}%`,
            opacity: SCREEN_GLOW[current],
            background:
              "radial-gradient(closest-side, rgba(190,225,255,0.85), transparent)",
          }}
        />

        {/*
          What is playing, seated in the glass.

          A picture tube is not a rectangle: the corners are rounded and the
          face bulges, so the video is clipped to a rounded box and the layers
          over it do the rest of the work of making it read as a screen rather
          than a video pasted onto a painting.
        */}
        <div
          className="absolute overflow-hidden rounded-[10%/13%]"
          style={{
            left: `${SCREEN.left}%`,
            top: `${SCREEN.top}%`,
            width: `${SCREEN.width}%`,
            height: `${SCREEN.height}%`,
          }}
        >
          {children}

          {/* Scanlines. Sized in viewport units so the line pitch stays fine
              at any scale rather than growing into stripes. */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                "repeating-linear-gradient(to bottom, rgba(0,0,0,0.20) 0px, rgba(0,0,0,0.20) 1px, transparent 1px, transparent 3px)",
              mixBlendMode: "multiply",
            }}
          />

          {/* Shadow mask: the faint RGB stripe of a real tube. */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.09]"
            style={{
              backgroundImage:
                "repeating-linear-gradient(to right, rgba(255,0,0,0.5) 0px, rgba(0,255,0,0.5) 1.5px, rgba(0,0,255,0.5) 3px, transparent 4.5px)",
              mixBlendMode: "screen",
            }}
          />

          {/* The glass itself: darker into the corners, with one sweep of
              reflection across the top. */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(115% 115% at 50% 45%, transparent 55%, rgba(0,0,0,0.55) 100%)",
            }}
          />
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[38%]"
            style={{
              background:
                "linear-gradient(to bottom, rgba(255,255,255,0.16), transparent)",
              borderRadius: "inherit",
            }}
          />
        </div>
      </div>
    </div>
  );
}
