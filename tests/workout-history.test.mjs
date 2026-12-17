import assert from "node:assert/strict";
import test from "node:test";
import { parseSessionLog, readPendingSession, toHistorySession, withResumeSession } from "../src/workout/history.ts";

const clientId = "820987e4-f48c-4a85-bb9b-0f3777140001";

function log(patch = {}) {
  return {
    clientId,
    name: " Foundation ",
    source: "sample",
    exerciseIds: [44, 5],
    exerciseNames: ["Swing", "Squat"],
    mode: "emom",
    durationSeconds: 1200,
    workSeconds: 30,
    restSeconds: 60,
    rounds: 3,
    emomPace: "reps",
    outcome: "completed",
    elapsedSeconds: 1200,
    ...patch,
  };
}

test("a finished session keeps the private snapshot and normalizes pace", () => {
  const parsed = parseSessionLog(log({ emomPace: "fullMinute" }));
  assert.equal(parsed.emomPace, "full_minute");
  assert.equal(parsed.name, "Foundation");
  assert.deepEqual(parsed.targets, ["", ""]);
  assert.deepEqual(parsed.exerciseIds, [44, 5]);
  assert.equal(toHistorySession({
    id: 7,
    name: parsed.name,
    source: parsed.source,
    exercise_names: parsed.exerciseNames,
    timer_mode: parsed.mode,
    outcome: parsed.outcome,
    elapsed_seconds: parsed.elapsedSeconds,
    completed_at: "2026-12-15T01:00:00Z",
  }).id, 7);
});

test("history rejects public visibility tricks and invalid timers", () => {
  assert.equal(parseSessionLog(log({ clientId: "nope" })), undefined);
  assert.equal(parseSessionLog(log({ exerciseIds: [44] })), undefined);
  assert.equal(parseSessionLog(log({ mode: "stopwatch", durationSeconds: 30 })), undefined);
  assert.equal(parseSessionLog(log({ mode: "intervals", durationSeconds: 90, rounds: 2, exerciseNames: ["Swing"] })), undefined);
  assert.equal(parseSessionLog(log({ mode: "emom", durationSeconds: 90 })), undefined);
  const stopwatch = parseSessionLog(log({
    mode: "stopwatch", durationSeconds: 0, rounds: 3, exerciseIds: [], outcome: "ended", elapsedSeconds: 45,
  }));
  assert.equal(stopwatch.mode, "stopwatch");
  assert.equal(stopwatch.exerciseIds.length, 0);
});

test("a pending session round-trips only as a real history log", () => {
  const parsed = parseSessionLog(log());
  assert.deepEqual(readPendingSession(JSON.stringify(parsed)), parsed);
  assert.equal(readPendingSession("{\"clientId\":\"nope\"}"), undefined);
  assert.equal(readPendingSession("not json"), undefined);
  assert.equal(readPendingSession(null), undefined);
  assert.equal(withResumeSession("/workout/run/the-foundation", false), "/workout/run/the-foundation");
  assert.equal(withResumeSession("/workout/run/the-foundation", true), "/workout/run/the-foundation?resumeSession=1");
  assert.equal(withResumeSession("/workout/run/the-foundation?repeat=saved", true), "/workout/run/the-foundation?repeat=saved&resumeSession=1");
});
