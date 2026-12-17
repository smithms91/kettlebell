import assert from "node:assert/strict";
import test from "node:test";
import { isShareToken, parseSharedItem, parseShareRequest, sharePath } from "../src/workout/share.ts";
import { planForSavedWorkout } from "../src/workout/share-run.ts";
import { defaultDraft } from "../src/workout/draft.ts";

const token = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQ";

test("share tokens are fixed-length and unguessable-shaped", () => {
  assert.equal(isShareToken(token), true);
  assert.equal(sharePath(token), `/share/${token}`);
  assert.equal(isShareToken(`${token}x`), false);
  assert.equal(isShareToken("short"), false);
  assert.equal(isShareToken(`${token.slice(0, 42)}+`), false);
  assert.equal(sharePath("nope"), undefined);
});

test("a share request is one saved workout or one history session", () => {
  assert.deepEqual(parseShareRequest({ kind: "saved_workout", id: "83FAE452-CC92-467C-8A56-20481A113C3A" }), {
    kind: "saved_workout",
    id: "83fae452-cc92-467c-8a56-20481a113c3a",
  });
  assert.deepEqual(parseShareRequest({ kind: "history_session", id: "12" }), { kind: "history_session", id: 12 });
  assert.equal(parseShareRequest({ kind: "history_session", id: 0 }), undefined);
  assert.equal(parseShareRequest({ kind: "public", id: token }), undefined);
});

test("a shared payload is one item and drops the owner", () => {
  const saved = parseSharedItem({
    kind: "saved_workout",
    name: " Long Rest ",
    owner_id: "83fae452-cc92-467c-8a56-20481a113c3a",
    timer_mode: "countdown",
    duration_seconds: 90,
    work_seconds: 30,
    rest_seconds: 60,
    rounds: 3,
    emom_pace: "reps",
    id: "83FAE452-CC92-467C-8A56-20481A113C3A",
    exercise_ids: [5],
    exercise_targets: ["10 reps"],
  });
  assert.equal(saved?.kind, "saved_workout");
  assert.equal(saved?.name, "Long Rest");
  assert.equal("owner_id" in (saved ?? {}), false);
  if (saved?.kind === "saved_workout") {
    assert.equal(saved.id, "83fae452-cc92-467c-8a56-20481a113c3a");
    assert.deepEqual(saved.draft.exerciseIds, [5]);
  }

  const session = parseSharedItem({
    kind: "history_session",
    name: "Private session",
    source: "custom",
    outcome: "ended",
    elapsed_seconds: 40,
    completed_at: "2026-12-15T00:00:00Z",
    timer_mode: "stopwatch",
    duration_seconds: 0,
    work_seconds: 30,
    rest_seconds: 60,
    rounds: 3,
    emom_pace: "reps",
    exercise_names: ["Swing"],
    visibility: "public",
  });
  assert.equal(session?.kind, "history_session");
  if (session?.kind === "history_session") {
    assert.deepEqual(session.exerciseNames, ["Swing"]);
    assert.equal(session.outcome, "ended");
  }
  assert.equal(parseSharedItem({ kind: "saved_workout", name: "Broken", timer_mode: "emom", duration_seconds: 30 }), undefined);
});

test("a shared workout can be started from its saved timer", () => {
  const draft = {
    ...defaultDraft,
    mode: "intervals",
    exerciseIds: [31, 16],
    targets: ["", ""],
    intervals: { workSeconds: 30, restSeconds: 60, rounds: 5 },
  };
  const plan = planForSavedWorkout(draft, draft.exerciseIds.length);
  assert.equal(plan?.mode, "intervals");
  if (plan?.mode === "intervals") {
    assert.equal(plan.schedule.workMs, 30_000);
    assert.equal(plan.schedule.restMs, 60_000);
    assert.equal(plan.schedule.rounds, 5);
  }
  assert.equal(planForSavedWorkout({ ...defaultDraft, mode: "emom", exerciseIds: [] }, 0), undefined);
});
