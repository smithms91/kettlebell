import assert from "node:assert/strict";
import test from "node:test";
import { elapsedAt, formatElapsed, readyTimer, settleTimer } from "../src/workout/timer.ts";

test("stopwatch counts up without a fixed session deadline", () => {
  const started = settleTimer(readyTimer, { type: "start", now: 1_000 });
  const later = settleTimer(started, { type: "tick", now: 61_500 });
  assert.equal(elapsedAt(later, 61_500), 60_500);
  assert.equal(formatElapsed(60_500), "01:00");
  assert.equal(later.phase, "running");
  const finished = settleTimer(later, { type: "finish", now: 91_500 });
  assert.deepEqual(finished, { phase: "complete", elapsedMs: 90_500 });
  assert.equal(formatElapsed(finished.elapsedMs), "01:30");
});
