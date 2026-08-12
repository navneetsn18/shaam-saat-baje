/**
 * The room is painted four times, once per part of the day, and the page shows
 * whichever one matches the clock in India.
 *
 * All four are the same room from the same camera, so the television keeps one
 * screen rectangle for every phase. That is the whole reason the video can be
 * mounted once and left alone: if the set moved between paintings, each would
 * need its own measured rect.
 */

export type Phase = "morning" | "afternoon" | "evening" | "night";

export const PHASES: Phase[] = ["morning", "afternoon", "evening", "night"];

export const PHASE_LABEL: Record<Phase, string> = {
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
  night: "Night",
};

/** The artwork's own aspect, used to size the room like a cover image. */
export const ROOM_ASPECT = 1920 / 1047;

/**
 * The television's glass, as a percentage of the artwork, measured off the
 * paintings and checked against all four.
 */
export const SCREEN = {
  left: 60.511,
  top: 48.242,
  width: 6.712,
  height: 8.724,
};

/**
 * The clock painted on the wall, as a percentage of the artwork. Its face is an
 * ellipse because that wall recedes; `squash` is the width-to-height ratio the
 * hands have to be drawn at to sit on it.
 */
export const WALL_CLOCK = {
  left: 27.76,
  top: 9.647,
  width: 1.354,
  height: 3.343,
  squash: 0.743,
};

/** Light the set throws back into the room, per phase. */
export const SCREEN_GLOW: Record<Phase, number> = {
  morning: 0.1,
  afternoon: 0.1,
  evening: 0.34,
  night: 0.5,
};

/** Hour of the day in India, wherever the viewer happens to be. */
export function istHour(now: Date = new Date()): number {
  return Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      hour12: false,
    }).format(now),
  );
}

export function phaseAt(now: Date = new Date()): Phase {
  const hour = istHour(now);
  if (hour >= 5 && hour < 11) return "morning";
  if (hour >= 11 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 20) return "evening";
  return "night";
}
