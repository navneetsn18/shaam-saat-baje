"use client";

import { useEffect, useState } from "react";

export type PresenceState =
  | { status: "connecting" }
  | { status: "live"; count: number }
  | { status: "error" };

const HEARTBEAT_MS = 8_000;

/**
 * One id per tab, not per mount. React remounts effects in development, and an
 * id drawn inside the effect registered the same tab twice, so a single open
 * page reported two people. sessionStorage is scoped to exactly one tab, which
 * is exactly the unit being counted.
 */
function tabId() {
  const existing = sessionStorage.getItem("presence-id");
  if (existing) return existing;
  const id = crypto.randomUUID();
  sessionStorage.setItem("presence-id", id);
  return id;
}

/**
 * A second id, in localStorage rather than sessionStorage, so a person opening
 * the site again next week counts as the same visitor rather than a new one.
 * It is a random value this browser made up: it identifies nobody.
 */
function visitorId() {
  try {
    const existing = localStorage.getItem("visitor-id");
    if (existing) return existing;
    const id = crypto.randomUUID();
    localStorage.setItem("visitor-id", id);
    return id;
  } catch {
    return null; // private mode, or storage disabled
  }
}

/**
 * A real count of the tabs open right now, from /api/presence. The tab
 * announces itself on a heartbeat and says goodbye when it closes. The number
 * is therefore always something that actually happened; if the endpoint fails
 * the readout disappears rather than being invented.
 */
export function usePresence(): PresenceState {
  const [state, setState] = useState<PresenceState>({ status: "connecting" });

  useEffect(() => {
    const id = tabId();
    const visitor = visitorId();
    const query = `id=${id}${visitor ? `&v=${visitor}` : ""}`;
    let cancelled = false;

    const beat = async () => {
      try {
        const res = await fetch(`/api/presence?${query}`, { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const { count } = await res.json();
        if (!cancelled) setState({ status: "live", count });
      } catch {
        if (!cancelled) setState({ status: "error" });
      }
    };

    beat();
    const timer = window.setInterval(beat, HEARTBEAT_MS);

    // A backgrounded tab has its timers throttled, so re-announce on return
    // rather than letting the entry expire while the page is still open.
    const onVisible = () => {
      if (document.visibilityState === "visible") beat();
    };
    document.addEventListener("visibilitychange", onVisible);

    // pagehide is the event that actually fires on mobile Safari and on bfcache
    // navigation, where unload does not.
    const onLeave = () => navigator.sendBeacon?.(`/api/presence?${query}&leave=1`);
    window.addEventListener("pagehide", onLeave);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pagehide", onLeave);
      onLeave();
    };
  }, []);

  return state;
}
