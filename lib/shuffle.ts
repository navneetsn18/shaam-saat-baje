"use client";

import { useMemo, useSyncExternalStore } from "react";
import { TRACKS } from "@/lib/schedule";

/**
 * Each visitor gets their own shuffled running order.
 *
 * The seed cannot be drawn during render, because the server and the client
 * would draw different numbers and the first client render has to match the
 * server's HTML. `useSyncExternalStore` is React's sanctioned way to say "this
 * value is deliberately different on the client": the server snapshot is null,
 * so the page renders in playlist order, and the client swaps in its own seed
 * on hydration.
 */
const clientSeed = typeof window === "undefined" ? null : Math.random();

const subscribe = () => () => {};
const getClientSnapshot = () => clientSeed;
const getServerSnapshot = () => null;

/** Mulberry32: small, seeded, and good enough to deal a playlist. */
function random(seed: number) {
  let state = Math.floor(seed * 2 ** 32) || 1;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates: every ordering equally likely, no track dealt twice. */
function shuffled(seed: number): number[] {
  const next = random(seed);
  const order = TRACKS.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/**
 * The visitor's running order, as indexes into TRACKS. Stable for the life of
 * the tab, so previous and next move through one deck rather than re-dealing.
 */
export function useShuffledOrder(): number[] {
  const seed = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);

  return useMemo(() => {
    if (seed === null) return TRACKS.map((_, i) => i);
    return shuffled(seed);
  }, [seed]);
}
