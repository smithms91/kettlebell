import assert from "node:assert/strict";
import test from "node:test";
import { intervalPosition, intervalSchedule } from "../src/workout/intervals.ts";
import { emomPosition, minuteMs, timedNeighbors } from "../src/workout/timer.ts";

test("EMOM jumps to whole minutes and stops at the first and last movement", () => {
  const duration = 3 * minuteMs;
  const neighbors = ms => timedNeighbors(ms, duration, minuteMs);
  assert.deepEqual(neighbors(59_999), { previous: undefined, next: 60_000 });
  const middle = neighbors(60_000);
  assert.deepEqual(middle, { previous: 0, next: 120_000 });
  assert.equal(emomPosition(["row", "press"], middle.next, 3).current, "row");
  assert.deepEqual(neighbors(179_999), { previous: 60_000, next: undefined });
});

test("during a rest, previous repeats the last work block and next skips the break", () => {
  const schedule = intervalSchedule({ workSeconds: 10, restSeconds: 5, rounds: 2 }, 2);
  const neighbors = ms => timedNeighbors(ms, schedule.durationMs, schedule.workMs, schedule.restMs);
  assert.deepEqual(neighbors(9_999), { previous: undefined, next: 15_000 });
  assert.deepEqual(neighbors(10_000), { previous: 0, next: 15_000 });
  const rest = neighbors(29_999);
  assert.deepEqual(rest, { previous: 15_000, next: 30_000 });
  assert.equal(intervalPosition(schedule, rest.next).round, 2);
  assert.deepEqual(neighbors(30_000), { previous: 15_000, next: 45_000 });
  assert.deepEqual(neighbors(54_999), { previous: 30_000, next: undefined });
});

test("no-rest sessions and a single work block have no phantom steps", () => {
  assert.deepEqual(timedNeighbors(0, 5000, 5000, 0), { previous: undefined, next: undefined });
  assert.deepEqual(timedNeighbors(5000, 10_000, 5000, 0), { previous: 0, next: undefined });
});
