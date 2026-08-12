import raw from "@/data/tracks.json";
import identData from "@/data/idents.json";

export type Track = {
  /** YouTube video id: what actually plays. */
  id: string;
  title: string;
  artist: string;
  seconds: number;
  /** The matched upload's own title, kept so a bad match is auditable. */
  youtubeTitle?: string;
};

export const PLAYLIST = (raw.source as unknown) as { spotifyPlaylistId?: string; name: string; cover?: string };

export const TRACKS: Track[] = (raw.tracks as Track[]).filter((t) => t.seconds > 0 && t.id);

/**
 * The short clips that play between songs when breaks are switched on, the way
 * a music channel cuts to its own idents instead of running music end to end.
 */
export const IDENTS: Track[] = (identData.idents as Track[]).filter(
  (i) => i.seconds > 0 && i.id,
);

/** Songs between one break and the next. */
export const SONGS_PER_BREAK = 3;

export type Item = { track: Track; isBreak: boolean };

/**
 * What plays in a given slot.
 *
 * With breaks on, every fourth slot is an ident, so the song index has to skip
 * the slots the breaks occupy or the running order would jump a song each time
 * one played.
 */
export function itemAt(slot: number, order: number[], breaks: boolean): Item {
  if (breaks && IDENTS.length) {
    const cycle = SONGS_PER_BREAK + 1;
    if (slot % cycle === SONGS_PER_BREAK) {
      const which = Math.floor(slot / cycle) % IDENTS.length;
      return { track: IDENTS[which], isBreak: true };
    }
    const songsSoFar = slot - Math.floor(slot / cycle);
    return { track: TRACKS[order[songsSoFar % order.length]], isBreak: false };
  }
  return { track: TRACKS[order[slot % order.length]], isBreak: false };
}

export const TOTAL_SECONDS = TRACKS.reduce((sum, t) => sum + t.seconds, 0);

export type Slot = {
  index: number;
  track: Track;
  /** Seconds already elapsed within this track. */
  offset: number;
  /** Seconds until the next track starts. */
  remaining: number;
  /** Unix ms at which this track started. */
  startedAt: number;
};

/**
 * The channel is a broadcast, not a player: position is a pure function of wall
 * clock, so every viewer on Earth lands on the same song at the same second
 * without a server, a socket, or a shared cursor. Joining late drops you into
 * the middle of a song, which is exactly what tuning into a station does.
 */
export function slotAt(nowMs: number): Slot {
  if (!TRACKS.length || TOTAL_SECONDS <= 0) {
    throw new Error("schedule is empty: run `npm run playlist`");
  }

  const nowSeconds = nowMs / 1000;
  let cursor = ((nowSeconds % TOTAL_SECONDS) + TOTAL_SECONDS) % TOTAL_SECONDS;

  let index = 0;
  while (cursor >= TRACKS[index].seconds) {
    cursor -= TRACKS[index].seconds;
    index++;
  }

  const track = TRACKS[index];
  return {
    index,
    track,
    offset: cursor,
    remaining: track.seconds - cursor,
    startedAt: nowMs - cursor * 1000,
  };
}

/** The next `count` tracks after `slot`, for the up-next rail. */
export function upcoming(slot: Slot, count: number): Track[] {
  return Array.from({ length: count }, (_, i) => TRACKS[(slot.index + 1 + i) % TRACKS.length]);
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
