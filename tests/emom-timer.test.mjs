import assert from "node:assert/strict";
import test from "node:test";
import { elapsedAt, emomPosition, formatRemaining, minuteMs, readyTimer, settleTimer } from "../src/workout/timer.ts";

const duration = 3 * minuteMs;
const step = (state, type, now) => settleTimer(state, { type, now }, duration);
const sequence = [4, 60];

test("starts with the first exercise and wraps exactly at the minute boundary", () => {
  const start = step(readyTimer, "start", 1200);
  assert.deepEqual(emomPosition(sequence, elapsedAt(start, 1200, duration), 3), { minute: 1, current: 4, next: 60, minuteRemainingMs: minuteMs });
  assert.equal(emomPosition(sequence, 59_999, 3).current, 4);
  assert.deepEqual(emomPosition(sequence, 60_000, 3), { minute: 2, current: 60, next: 4, minuteRemainingMs: minuteMs });
  assert.deepEqual(emomPosition(sequence, 120_000, 3), { minute: 3, current: 4, next: undefined, minuteRemainingMs: minuteMs });
  assert.equal(emomPosition(sequence, duration, 3), null);
});

test("paused time does not count and a single late tick catches up across minutes", () => {
  const start = step(readyTimer, "start", 1000);
  const pause = step(start, "pause", 31_000);
  assert.equal(pause.phase, "paused");
  assert.equal(elapsedAt(pause, 200_000, duration), 30_000);
  const resume = step(pause, "resume", 200_000);
  const tick = step(resume, "tick", 300_000);
  assert.equal(elapsedAt(tick, 300_000, duration), 130_000);
  assert.equal(emomPosition(sequence, 130_000, 3).minute, 3);
  assert.equal(step(tick, "tick", 351_000).phase, "complete");
});

test("end stops early, completion wins at deadline, and restart resets the clock", () => {
  const start = step(readyTimer, "start", 0);
  const stopped = step(start, "end", 12_500);
  assert.deepEqual(stopped, { phase: "ended", elapsedMs: 12_500 });
  assert.equal(step(stopped, "tick", 400_000), stopped);
  const done = step(start, "end", duration);
  assert.deepEqual(done, { phase: "complete", elapsedMs: duration });
  for (const state of [done, stopped]) {
    assert.deepEqual(step(state, "start", 500_000), { phase: "running", elapsedMs: 0, startedAt: 500_000 });
  }
});

test("supports a single repeated movement and formats seconds without showing zero early", () => {
  assert.equal(emomPosition([1], minuteMs, 3).current, 1);
  assert.equal(emomPosition([], 0, 3), null);
  assert.equal(formatRemaining(0), "00:00");
  assert.equal(formatRemaining(1), "00:01");
  assert.equal(formatRemaining(59_001), "01:00");
  assert.equal(formatRemaining(120 * minuteMs), "120:00");
});
