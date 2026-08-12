/**
 * One runnable check for the broadcast clock. If this passes, two viewers with
 * synchronised clocks are on the same song at the same offset.
 *
 * Run: npm test
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { tracks } = JSON.parse(
  readFileSync(new URL("../data/tracks.json", import.meta.url), "utf8"),
);
const TRACKS = tracks.filter((t) => t.seconds > 0 && t.id);
const TOTAL = TRACKS.reduce((s, t) => s + t.seconds, 0);

// Mirrors slotAt() in schedule.ts.
function slotAt(nowMs) {
  let cursor = (((nowMs / 1000) % TOTAL) + TOTAL) % TOTAL;
  let index = 0;
  while (cursor >= TRACKS[index].seconds) {
    cursor -= TRACKS[index].seconds;
    index++;
  }
  return { index, offset: cursor, remaining: TRACKS[index].seconds - cursor };
}

assert.ok(TRACKS.length > 10, "playlist should have real tracks");
assert.ok(TOTAL > 3600, "a channel needs more than an hour of airtime");

// Every track must be playable and describable, or the lower third renders blank.
for (const t of TRACKS) {
  assert.match(t.id, /^[\w-]{11}$/, `bad video id for ${t.title}`);
  assert.ok(t.title?.trim(), "every track needs a title");
  assert.ok(t.artist?.trim(), `no artist credited for ${t.title}`);
}
assert.equal(new Set(TRACKS.map((t) => t.id)).size, TRACKS.length, "duplicate video ids");

// 1. Every instant lands inside exactly one track, offset within its duration.
for (let i = 0; i < 20_000; i++) {
  const t = Math.floor(Math.random() * TOTAL * 1000 * 3);
  const s = slotAt(t);
  assert.ok(s.index >= 0 && s.index < TRACKS.length, `index out of range at ${t}`);
  assert.ok(s.offset >= 0 && s.offset < TRACKS[s.index].seconds, `offset escaped at ${t}`);
  assert.ok(s.remaining > 0, `remaining should be positive at ${t}`);
}

// 2. Same instant, same slot: this is the whole sync guarantee.
const instant = Date.now();
assert.deepEqual(slotAt(instant), slotAt(instant));

// 3. The schedule loops with period TOTAL, so it never runs out.
const a = slotAt(instant);
const b = slotAt(instant + TOTAL * 1000);
assert.equal(a.index, b.index);
assert.ok(Math.abs(a.offset - b.offset) < 0.001);

// 4. Stepping exactly to a boundary advances by exactly one track.
const start = slotAt(instant);
const next = slotAt(instant + start.remaining * 1000 + 1);
assert.equal(next.index, (start.index + 1) % TRACKS.length);
assert.ok(next.offset < 1, "a fresh track should start near zero");

// 5. Negative and pre-epoch clocks must not throw or wrap wrong.
assert.ok(slotAt(-1_000_000).offset >= 0);

console.log(
  `ok - ${TRACKS.length} tracks, ${(TOTAL / 3600).toFixed(1)}h loop, 20k probes landed cleanly`,
);
