import "server-only";

/**
 * Site statistics, derived from the presence heartbeat that already runs.
 *
 * Every open tab pings /api/presence every few seconds with two ids: one for
 * the tab (sessionStorage, so a session is one tab) and one for the browser
 * (localStorage, so a returning visitor is recognisable). That single stream is
 * enough to answer everything on the analytics page without adding a tracker or
 * storing anything identifying: no IP, no user agent, no referrer, no fingerprint.
 *
 * ponytail: it lives in memory. That means the numbers reset on deploy and each
 * serverless instance only sees its own traffic, so treat them as "what this
 * instance has seen since it booted" rather than all-time truth. Everything
 * here is a pure function of the two maps below, so moving to Redis or Postgres
 * later is a change of storage, not of logic.
 */

const SESSION_TTL_MS = 20_000;
/** Completed sessions kept for the averages. Bounded so memory cannot run away. */
const HISTORY_LIMIT = 5_000;

type Session = { visitor: string; first: number; last: number };

type Store = {
  bootedAt: number;
  /** Live sessions, keyed by tab id. */
  live: Map<string, Session>;
  /** Durations, in ms, of sessions that have ended. */
  history: number[];
  /** First time each visitor was seen, for new vs returning. */
  visitors: Map<string, number>;
  sessionsStarted: number;
  peakConcurrent: number;
  totalListeningMs: number;
};

const globalForStats = globalThis as typeof globalThis & { __stats?: Store };

const store: Store = (globalForStats.__stats ??= {
  bootedAt: Date.now(),
  live: new Map(),
  history: [],
  visitors: new Map(),
  sessionsStarted: 0,
  peakConcurrent: 0,
  totalListeningMs: 0,
});

/** Retire sessions we have not heard from lately, banking their duration. */
function sweep(now: number) {
  for (const [tab, session] of store.live) {
    if (now - session.last <= SESSION_TTL_MS) continue;
    const duration = session.last - session.first;
    if (duration > 0) {
      store.history.push(duration);
      store.totalListeningMs += duration;
      if (store.history.length > HISTORY_LIMIT) store.history.shift();
    }
    store.live.delete(tab);
  }
}

/** A heartbeat. Returns the current number of live tabs. */
export function heartbeat(tab: string, visitor: string | null): number {
  const now = Date.now();
  sweep(now);

  const existing = store.live.get(tab);
  if (existing) {
    existing.last = now;
  } else {
    store.live.set(tab, { visitor: visitor ?? tab, first: now, last: now });
    store.sessionsStarted++;
    if (visitor && !store.visitors.has(visitor)) store.visitors.set(visitor, now);
  }

  store.peakConcurrent = Math.max(store.peakConcurrent, store.live.size);
  return store.live.size;
}

/** A tab said goodbye, so bank it now rather than waiting out the TTL. */
export function leave(tab: string): number {
  const session = store.live.get(tab);
  if (session) {
    const duration = session.last - session.first;
    if (duration > 0) {
      store.history.push(duration);
      store.totalListeningMs += duration;
      if (store.history.length > HISTORY_LIMIT) store.history.shift();
    }
    store.live.delete(tab);
  }
  return store.live.size;
}

export type Stats = {
  bootedAt: number;
  uptimeMs: number;
  liveNow: number;
  peakConcurrent: number;
  sessionsStarted: number;
  uniqueVisitors: number;
  newVisitorsToday: number;
  returningShare: number | null;
  averageSessionMs: number | null;
  medianSessionMs: number | null;
  longestSessionMs: number | null;
  longestLiveMs: number | null;
  totalListeningMs: number;
  completedSessions: number;
};

export function snapshot(): Stats {
  const now = Date.now();
  sweep(now);

  const durations = [...store.history].sort((a, b) => a - b);
  const live = [...store.live.values()];

  const dayAgo = now - 24 * 60 * 60 * 1000;
  const newToday = [...store.visitors.values()].filter((t) => t >= dayAgo).length;

  // A visitor with more than one session has come back at least once.
  const perVisitor = new Map<string, number>();
  for (const s of live) perVisitor.set(s.visitor, (perVisitor.get(s.visitor) ?? 0) + 1);

  return {
    bootedAt: store.bootedAt,
    uptimeMs: now - store.bootedAt,
    liveNow: store.live.size,
    peakConcurrent: store.peakConcurrent,
    sessionsStarted: store.sessionsStarted,
    uniqueVisitors: store.visitors.size,
    newVisitorsToday: newToday,
    returningShare:
      store.visitors.size > 0
        ? Math.max(0, store.sessionsStarted - store.visitors.size) / store.sessionsStarted
        : null,
    averageSessionMs: durations.length
      ? durations.reduce((a, b) => a + b, 0) / durations.length
      : null,
    medianSessionMs: durations.length ? durations[Math.floor(durations.length / 2)] : null,
    longestSessionMs: durations.length ? durations[durations.length - 1] : null,
    longestLiveMs: live.length ? Math.max(...live.map((s) => now - s.first)) : null,
    totalListeningMs: store.totalListeningMs + live.reduce((sum, s) => sum + (now - s.first), 0),
    completedSessions: durations.length,
  };
}
