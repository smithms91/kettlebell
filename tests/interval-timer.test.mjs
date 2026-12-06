import assert from "node:assert/strict";
import test from "node:test";
import { intervalPosition, intervalSchedule, parseIntervalSettings } from "../src/workout/intervals.ts";
import { elapsedAt, readyTimer, settleTimer } from "../src/workout/timer.ts";

test("30 on/60 off advances one exercise per work interval and skips the final rest", () => {
  const schedule = intervalSchedule({ workSeconds: 30, restSeconds: 60, rounds: 2 }, 2);
  assert.equal(schedule.durationMs, 300_000);
  assert.deepEqual(intervalPosition(schedule, 0), {
    phase: "work", round: 1, interval: 1, exerciseIndex: 0, nextExerciseIndex: 1, nextPhase: "rest",
    phaseDurationMs: 30_000, phaseRemainingMs: 30_000,
  });
  assert.equal(intervalPosition(schedule, 29_999).phaseRemainingMs, 1);
  assert.deepEqual(intervalPosition(schedule, 30_000), {
    phase: "rest", round: 1, interval: 1, exerciseIndex: 0, nextExerciseIndex: 1, nextPhase: "work",
    phaseDurationMs: 60_000, phaseRemainingMs: 60_000,
  });
  assert.equal(intervalPosition(schedule, 90_000).exerciseIndex, 1);
  assert.equal(intervalPosition(schedule, 179_999).round, 1);
  assert.equal(intervalPosition(schedule, 180_000).round, 2);
  assert.equal(intervalPosition(schedule, 180_000).exerciseIndex, 0);
  assert.deepEqual(intervalPosition(schedule, 270_000), {
    phase: "work", round: 2, interval: 4, exerciseIndex: 1, nextExerciseIndex: undefined, nextPhase: "complete",
    phaseDurationMs: 30_000, phaseRemainingMs: 30_000,
  });
  assert.equal(intervalPosition(schedule, 300_000), null);
});

test("zero rest, one interval, and standalone rounds have well-defined boundaries", () => {
  const noRest = intervalSchedule({ workSeconds: 5, restSeconds: 0, rounds: 2 }, 2);
  assert.equal(noRest.durationMs, 20_000);
  assert.equal(intervalPosition(noRest, 4999).nextPhase, "work");
  assert.equal(intervalPosition(noRest, 5000).phase, "work");
  assert.equal(intervalPosition(noRest, 5000).exerciseIndex, 1);
  const standalone = intervalSchedule({ workSeconds: 30, restSeconds: 60, rounds: 2 }, 0);
  assert.equal(standalone.steps, 2);
  assert.equal(standalone.durationMs, 120_000);
  assert.equal(intervalPosition(standalone, 90_000).round, 2);
  const singleInterval = intervalSchedule({ workSeconds: 30, restSeconds: 60, rounds: 1 }, 0);
  assert.equal(singleInterval.durationMs, 30_000);
  assert.equal(intervalPosition(singleInterval, 0).nextPhase, "complete");
});

test("pausing in rest freezes that phase; a delayed tick catches up across rounds", () => {
  const schedule = intervalSchedule({ workSeconds: 30, restSeconds: 60, rounds: 3 }, 2);
  const send = (state, type, now) => settleTimer(state, { type, now }, schedule.durationMs);
  const position = (state, now) => intervalPosition(schedule, elapsedAt(state, now, schedule.durationMs));
  const started = send(readyTimer, "start", 1000);
  const paused = send(started, "pause", 46_000);
  assert.equal(position(paused, 100_000).phase, "rest");
  assert.equal(position(paused, 100_000).phaseRemainingMs, 45_000);
  const resumed = send(paused, "resume", 100_000);
  const after = send(resumed, "tick", 430_000);
  assert.equal(position(after, 430_000).round, 3);
  assert.equal(position(after, 430_000).phase, "work");
  assert.equal(position(after, 430_000).phaseRemainingMs, 15_000);
  assert.deepEqual(send(after, "tick", 1_000_000), { phase: "complete", elapsedMs: schedule.durationMs });
});

test("validates interval input and caps derived session length without allowing partial intervals", () => {
  for (const [workSeconds, restSeconds, rounds] of [["0", "60", "2"], ["30", "", "2"], ["30", "-1", "2"],
    ["1e2", "0", "1"], ["30", "60.5", "2"], ["30", "60", "0"], ["30", "60", "101"], ["601", "0", "1"]]) {
    assert.equal(parseIntervalSettings({ workSeconds, restSeconds, rounds }), undefined);
  }
  assert.deepEqual(parseIntervalSettings({ workSeconds: "30", restSeconds: "60", rounds: "3" }),
    { workSeconds: 30, restSeconds: 60, rounds: 3 });
  assert.equal(intervalSchedule({ workSeconds: 600, restSeconds: 0, rounds: 12 }, 0).durationMs, 7_200_000);
  assert.equal(intervalSchedule({ workSeconds: 600, restSeconds: 0, rounds: 13 }, 0), undefined);
});
