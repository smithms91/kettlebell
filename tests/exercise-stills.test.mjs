import assert from "node:assert/strict";
import test from "node:test";
import { exerciseStill } from "../src/data/exercise-stills.ts";
import { exerciseReviewRows } from "../src/data/exercise-review-rows.ts";
import { candidateInfo } from "../src/data/review-candidates.ts";
import { sampleExercises } from "../src/data/sample-exercises.ts";

const fixtures = new Map(Object.values(sampleExercises).map((exercise) => [exercise.id, exercise]));

test("stills attach only to the first sixteen catalog exercises", () => {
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
  ]);
});

test("an unfamiliar slug can still match the reserved source id", () => {
  assert.equal(exerciseStill({ id: 4, slug: "deadlift" })?.src, "/exercises/kettlebell-deadlift.jpg");
  assert.equal(exerciseStill({ id: 99, slug: "two-hand-swing" }), undefined);
});
