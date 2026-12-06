import assert from "node:assert/strict";
import test from "node:test";
import { elapsedAt, formatRemaining, manualPosition, readyTimer, settleTimer } from "../src/workout/timer.ts";

test("counts down a non-minute duration and catches up without advancing selected exercises", () => {
  const duration = 90_000;
  const send = (state, type, now) => settleTimer(state, { type, now }, duration);
  const sequence = ["squat", "carry"];
  const step = 0;
  const started = send(readyTimer, "start", 1_000);
  const paused = send(started, "pause", 31_000);
  assert.equal(formatRemaining(duration - elapsedAt(paused, 100_000, duration)), "01:00");
  const resumed = send(paused, "resume", 101_000);
  const lateTick = send(resumed, "tick", 159_500);
  assert.equal(formatRemaining(duration - elapsedAt(lateTick, 159_500, duration)), "00:02");
  assert.equal(manualPosition(sequence, step).current, "squat");
  const finished = send(lateTick, "tick", 250_000);
  assert.deepEqual(finished, { phase: "complete", elapsedMs: duration });
  assert.equal(send(finished, "start", 251_000).elapsedMs, 0);
});

test("manual progress wraps in a custom countdown but identifies the final sample exercise", () => {
  const sequence = ["deadlift", "row", "carry"];
  assert.equal(manualPosition([], 0), null);
  assert.deepEqual(manualPosition(sequence, 0, 3), { index: 0, current: "deadlift", next: "row", round: 1 });
  assert.deepEqual(manualPosition(sequence, 3, 3), { index: 0, current: "deadlift", next: "row", round: 2 });
  assert.deepEqual(manualPosition(sequence, 8, 3), { index: 2, current: "carry", next: undefined, round: 3 });
  assert.deepEqual(manualPosition(sequence, 8), { index: 2, current: "carry", next: "deadlift", round: 3 });
});

test("finishing planned rounds records time used and differs from ending early", () => {
  const duration = 120_000;
  const started = settleTimer(readyTimer, { type: "start", now: 0 }, duration);
  assert.deepEqual(settleTimer(started, { type: "finish", now: 90_000 }, duration), { phase: "complete", elapsedMs: 90_000 });
  assert.deepEqual(settleTimer(started, { type: "end", now: 90_000 }, duration), { phase: "ended", elapsedMs: 90_000 });
});
