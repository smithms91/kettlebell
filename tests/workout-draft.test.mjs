import assert from "node:assert/strict";
import test from "node:test";
import {
  alignTargets, composeTarget, defaultDraft, draftKey, loadDraft, moveExercise, moveTargets, normalizeTarget,
  hasRequiredTargets, splitTarget, targetUnitLabel,
  parseDuration, parseTimerDuration, persistDraft, showExerciseTargets,
} from "../src/workout/draft.ts";
import { defaultIntervals } from "../src/workout/intervals.ts";

test("validates duration and does not change order on a boundary move", () => {
  for (const value of ["", "0", "121", "2.5", "1e2", "Infinity"]) assert.equal(parseDuration(value), undefined);
  for (const value of ["1", "20", "30", "120"]) assert.equal(parseDuration(value), Number(value));
  const ids = [1, 44, 60];
  assert.equal(moveExercise(ids, 0, -1), ids);
  assert.equal(moveExercise(ids, 2, 1), ids);
  assert.deepEqual(moveExercise(ids, 2, -1), [1, 60, 44]);
  assert.deepEqual(moveExercise(ids, 0, 1), [44, 1, 60]);
  assert.deepEqual(moveTargets(["a", "b", "c"], 2, -1), ["a", "c", "b"]);
});

test("validates countdown seconds without changing whole-minute EMOM rules", () => {
  for (const [minutes, seconds] of [["", ""], ["0", "0"], ["1", "60"], ["2.5", "4"], ["1", "-1"], ["120", "1"]]) {
    assert.equal(parseTimerDuration("countdown", minutes, seconds), undefined);
  }
  assert.equal(parseTimerDuration("countdown", "", "1"), 1);
  assert.equal(parseTimerDuration("countdown", "1", "30"), 90);
  assert.equal(parseTimerDuration("countdown", "120", ""), 7200);
  assert.equal(parseTimerDuration("emom", "2", "30"), 120);
  assert.equal(parseTimerDuration("emom", "0", "30"), undefined);
});

test("normalizes optional targets and hides them for work/rest or full-minute EMOM", () => {
  assert.equal(normalizeTarget("  10 reps "), "10 reps");
  assert.equal(normalizeTarget("x".repeat(50)), "x".repeat(40));
  assert.equal(normalizeTarget("bad\u0000"), undefined);
  assert.deepEqual(alignTargets([1, 2], ["8 reps"]), ["8 reps", ""]);
  assert.equal(showExerciseTargets({ mode: "countdown", emomPace: "reps" }), true);
  assert.equal(showExerciseTargets({ mode: "emom", emomPace: "reps" }), true);
  assert.equal(showExerciseTargets({ mode: "emom", emomPace: "fullMinute" }), false);
  assert.equal(showExerciseTargets({ mode: "intervals", emomPace: "reps" }), false);
  const withExercises = { exerciseIds: [1, 2], targets: ["8 reps", ""] };
  assert.equal(hasRequiredTargets({ mode: "countdown", emomPace: "reps", ...withExercises }), false);
  assert.equal(hasRequiredTargets({ mode: "emom", emomPace: "reps", exerciseIds: [1, 2], targets: ["8 reps", "6 reps"] }), true);
  assert.equal(hasRequiredTargets({ mode: "emom", emomPace: "reps", exerciseIds: [1], targets: ["0 reps"] }), false);
  assert.equal(hasRequiredTargets({ mode: "emom", emomPace: "fullMinute", ...withExercises }), true);
  assert.equal(hasRequiredTargets({ mode: "intervals", emomPace: "reps", ...withExercises }), true);
  assert.equal(hasRequiredTargets({ mode: "countdown", emomPace: "reps", exerciseIds: [], targets: [] }), true);
  assert.deepEqual(splitTarget("6 reps per side"), { amount: "6", unit: "reps per side" });
  assert.deepEqual(splitTarget("30 sec per side"), { amount: "30", unit: "sec per side" });
  assert.deepEqual(splitTarget(""), { amount: "", unit: "reps" });
  assert.equal(composeTarget("8", "reps"), "8 reps");
  assert.equal(composeTarget("", "reps per side"), "");
  assert.equal(targetUnitLabel("sec per side"), "seconds per side");
});

test("round-trips mode and ordered draft with unknown IDs available for repair", () => {
  const map = new Map();
  const storage = () => ({ getItem: (key) => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) });
  const draft = {
    version: 4,
    mode: "intervals",
    durationSeconds: 90,
    intervals: { workSeconds: 30, restSeconds: 60, rounds: 2 },
    emomPace: "reps",
    exerciseIds: [60, 2, 9999],
    targets: ["", "6 reps", ""],
  };
  assert.deepEqual(loadDraft(storage), { draft: defaultDraft, storage: "saved" });
  assert.equal(persistDraft(storage, draft), "saved");
  assert.deepEqual(loadDraft(storage), { draft, storage: "saved" });
  assert.deepEqual(JSON.parse(map.get(draftKey)), draft);
});

test("preserves old EMOM duration and ordered IDs without overwriting on read", () => {
  const raw = JSON.stringify({ version: 1, durationMinutes: 30, exerciseIds: [44, 5, 9999] });
  const storage = () => ({ getItem: () => raw, setItem: () => assert.fail("read must not rewrite") });
  assert.deepEqual(loadDraft(storage), {
    draft: {
      version: 4, mode: "emom", durationSeconds: 1800, intervals: defaultIntervals, emomPace: "reps",
      exerciseIds: [44, 5, 9999], targets: ["", "", ""],
    },
    storage: "saved",
  });
});

test("upgrades an earlier countdown without changing its duration or order", () => {
  const raw = JSON.stringify({ version: 2, mode: "countdown", durationSeconds: 90, exerciseIds: [2, 1] });
  assert.deepEqual(loadDraft(() => ({ getItem: () => raw })), {
    draft: {
      version: 4, mode: "countdown", durationSeconds: 90, intervals: defaultIntervals, emomPace: "reps",
      exerciseIds: [2, 1], targets: ["", ""],
    },
    storage: "saved",
  });
});

test("handles malformed, unsupported, denied, and full storage", () => {
  for (const raw of ["{bad json", "null", '{"version":0}', '{"version":1,"durationMinutes":99,"exerciseIds":[null]}',
    '{"version":2,"mode":"interval","durationSeconds":60,"exerciseIds":[]}',
    '{"version":2,"mode":"emom","durationSeconds":90,"exerciseIds":[]}',
    '{"version":2,"mode":"countdown","durationSeconds":0,"exerciseIds":[]}',
    '{"version":3,"mode":"intervals","durationSeconds":90,"intervals":{"workSeconds":1,"restSeconds":-1,"rounds":3},"exerciseIds":[2]}',
    '{"version":4,"mode":"countdown","durationSeconds":90,"intervals":{"workSeconds":30,"restSeconds":60,"rounds":3},"emomPace":"reps","exerciseIds":[2],"targets":[]}']) {
    assert.deepEqual(loadDraft(() => ({ getItem: () => raw })), { draft: defaultDraft, storage: "invalid" });
  }
  const denied = () => { throw new Error("storage denied"); };
  const full = () => ({ setItem: denied });
  assert.deepEqual(loadDraft(denied), { draft: defaultDraft, storage: "temporary" });
  assert.equal(persistDraft(denied, defaultDraft), "temporary");
  assert.equal(persistDraft(full, defaultDraft), "temporary");
});
