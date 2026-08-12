"use client";

import { useSyncExternalStore } from "react";
import { WALL_CLOCK } from "@/lib/daylight";

/**
 * Hands for the clock painted on the wall.
 *
 * The face in the artwork is empty, so this draws only the hands, over it, set
 * to the real time in India. The face is an ellipse rather than a circle
 * because that wall recedes from the camera, so the hands are drawn in a
 * circular space and then squashed horizontally by the same ratio. Rotating
 * first and squashing second is what keeps them on the face instead of
 * sweeping outside it.
 */

/** Minutes since midnight IST, or -1 on the server where there is no clock. */
function minutesIST(): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return hour * 60 + minute;
}

// The snapshot is a plain number that only changes once a minute, which is what
// keeps useSyncExternalStore from looping.
const subscribe = (onChange: () => void) => {
  const timer = window.setInterval(onChange, 15_000);
  return () => window.clearInterval(timer);
};
const getServerSnapshot = () => -1;

export function WallClock() {
  const minutes = useSyncExternalStore(subscribe, minutesIST, getServerSnapshot);

  // Server render draws nothing, so there is no wrong time on screen and no
  // hydration mismatch when the real one arrives.
  if (minutes < 0) return null;

  const minuteAngle = (minutes % 60) * 6;
  const hourAngle = ((minutes / 60) % 12) * 30;

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute"
      style={{
        left: `${WALL_CLOCK.left}%`,
        top: `${WALL_CLOCK.top}%`,
        width: `${WALL_CLOCK.width}%`,
        height: `${WALL_CLOCK.height}%`,
      }}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full overflow-visible">
        {/* Squash last, so the rotation inside stays circular. */}
        <g transform={`translate(50 50) scale(${WALL_CLOCK.squash} 1)`}>
          <g
            stroke="#f4f1ea"
            strokeLinecap="round"
            opacity="0.82"
            style={{ filter: "drop-shadow(0 0 1.5px rgba(0,0,0,0.65))" }}
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="-26"
              strokeWidth="7"
              transform={`rotate(${hourAngle})`}
            />
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="-38"
              strokeWidth="5"
              transform={`rotate(${minuteAngle})`}
            />
          </g>
          <circle r="4" fill="#f4f1ea" opacity="0.82" />
        </g>
      </svg>
    </div>
  );
}
