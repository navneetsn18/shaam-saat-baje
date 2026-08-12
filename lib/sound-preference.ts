"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether this browser wants sound.
 *
 * Kept out of React state because the very first render has to know it: the
 * player asks for audible autoplay immediately, and someone who muted the page
 * last time should not get a burst of sound before an effect can correct it.
 *
 * `useSyncExternalStore` is the sanctioned way to read something that is
 * deliberately different on the client. The server always answers "on", so the
 * markup matches, and React re-renders with the real preference after hydration.
 */

const KEY = "sound-preference";
type Preference = "on" | "off";

let cached: Preference | null = null;
const listeners = new Set<() => void>();

function read(): Preference {
  if (cached !== null) return cached;
  try {
    cached = localStorage.getItem(KEY) === "off" ? "off" : "on";
  } catch {
    cached = "on"; // private mode, or storage disabled
  }
  return cached;
}

export function setSoundPreference(preference: Preference) {
  cached = preference;
  try {
    localStorage.setItem(KEY, preference);
  } catch {
    // Not being able to remember is not a reason to fail.
  }
  for (const listener of listeners) listener();
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

const getServerSnapshot = (): Preference => "on";

export function useSoundPreference(): Preference {
  return useSyncExternalStore(subscribe, read, getServerSnapshot);
}
