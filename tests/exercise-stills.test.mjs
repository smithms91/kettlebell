import assert from "node:assert/strict";
import test from "node:test";
import { exerciseStill } from "../src/data/exercise-stills.ts";
import { exerciseReviewRows } from "../src/data/exercise-review-rows.ts";
import { candidateInfo } from "../src/data/review-candidates.ts";
import { sampleExercises } from "../src/data/sample-exercises.ts";

const fixtures = new Map(Object.values(sampleExercises).map((exercise) => [exercise.id, exercise]));

test("stills attach only to exercises that have a photo", () => {
  const attached = exerciseReviewRows.flatMap((row) => {
    const info = candidateInfo(row, fixtures.get(row.id));
    const still = exerciseStill(info);
    return still ? [[info.slug, still.src]] : [];
  });
  assert.deepEqual(attached, [
    ["goblet-squat", "/exercises/goblet-squat.jpg"],
    ["sumo-squat", "/exercises/sumo-squat.jpg"],
    ["romanian-deadlift", "/exercises/romanian-deadlift.jpg"],
    ["kettlebell-deadlift", "/exercises/kettlebell-deadlift.jpg"],
    ["single-leg-romanian-deadlift", "/exercises/single-leg-romanian-deadlift.jpg"],
    ["reverse-lunge", "/exercises/reverse-lunge.jpg"],
    ["forward-lunge", "/exercises/forward-lunge.jpg"],
    ["walking-lunge", "/exercises/walking-lunge.jpg"],
    ["bulgarian-split-squat", "/exercises/bulgarian-split-squat.jpg"],
    ["step-up", "/exercises/step-up.jpg"],
    ["single-arm-overhead-press", "/exercises/single-arm-overhead-press.jpg"],
    ["double-kb-overhead-press", "/exercises/double-kb-overhead-press.jpg"],
    ["kb-floor-press", "/exercises/kb-floor-press.jpg"],
    ["single-arm-floor-press", "/exercises/single-arm-floor-press.jpg"],
    ["bent-over-row", "/exercises/bent-over-row.jpg"],
    ["single-arm-row", "/exercises/single-arm-row.jpg"],
    ["gorilla-row", "/exercises/gorilla-row.jpg"],
    ["renegade-row", "/exercises/renegade-row.jpg"],
    ["upright-row", "/exercises/upright-row.jpg"],
    ["biceps-curl", "/exercises/biceps-curl.jpg"],
    ["turkish-get-up", "/exercises/turkish-get-up.jpg"],
    ["windmill", "/exercises/windmill.jpg"],
    ["russian-twist", "/exercises/russian-twist.jpg"],
    ["halo", "/exercises/halo.jpg"],
    ["sit-up", "/exercises/sit-up.jpg"],
    ["dead-bug", "/exercises/dead-bug.jpg"],
    ["plank-pull-through", "/exercises/plank-pull-through.jpg"],
    ["suitcase-carry", "/exercises/suitcase-carry.jpg"],
    ["double-front-rack-carry", "/exercises/double-front-rack-carry.jpg"],
    ["overhead-carry", "/exercises/overhead-carry.jpg"],
    ["two-hand-swing", "/exercises/two-hand-swing.jpg"],
    ["single-arm-swing", "/exercises/single-arm-swing.jpg"],
    ["alternating-swing", "/exercises/alternating-swing.jpg"],
    ["clean", "/exercises/clean.jpg"],
    ["single-arm-snatch", "/exercises/single-arm-snatch.jpg"],
    ["clean-and-press", "/exercises/clean-and-press.jpg"],
    ["double-kb-clean", "/exercises/double-kb-clean.jpg"],
    ["thruster", "/exercises/thruster.jpg"],
    ["high-pull", "/exercises/high-pull.jpg"],
    ["burpee-to-deadlift", "/exercises/burpee-to-deadlift.jpg"],
  ]);
});

test("an unfamiliar slug can still match the reserved source id", () => {
  assert.equal(exerciseStill({ id: 4, slug: "deadlift" })?.src, "/exercises/kettlebell-deadlift.jpg");
  assert.equal(exerciseStill({ id: 99, slug: "figure-eight" }), undefined);
  assert.equal(exerciseStill({ id: 41, slug: "lateral-lunge" }), undefined);
  assert.equal(exerciseStill({ id: 46, slug: "around-the-body-pass" }), undefined);
});
