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
    ["lateral-lunge", "/exercises/lateral-lunge.jpg"],
    ["cossack-squat", "/exercises/cossack-squat.jpg"],
    ["lateral-step-up", "/exercises/lateral-step-up.jpg"],
    ["single-leg-deadlift", "/exercises/single-leg-deadlift.jpg"],
    ["rotational-deadlift", "/exercises/rotational-deadlift.jpg"],
    ["around-the-body-pass", "/exercises/around-the-body-pass.jpg"],
    ["figure-eight", "/exercises/figure-eight.jpg"],
    ["lunge-with-rotation", "/exercises/lunge-with-rotation.jpg"],
    ["single-arm-front-rack-reverse-lunge", "/exercises/single-arm-front-rack-reverse-lunge.jpg"],
    ["split-stance-row", "/exercises/split-stance-row.jpg"],
    ["farmers-carry", "/exercises/farmers-carry.jpg"],
    ["bottoms-up-press", "/exercises/bottoms-up-press.jpg"],
    ["bottoms-up-carry", "/exercises/bottoms-up-carry.jpg"],
    ["pullover", "/exercises/pullover.jpg"],
    ["triceps-extension", "/exercises/triceps-extension.jpg"],
    ["lateral-raise", "/exercises/lateral-raise.jpg"],
    ["glute-bridge", "/exercises/glute-bridge.jpg"],
    ["hip-thrust", "/exercises/hip-thrust.jpg"],
    ["single-leg-glute-bridge", "/exercises/single-leg-glute-bridge.jpg"],
  ]);
});

test("an unfamiliar slug can still match the reserved source id", () => {
  assert.equal(exerciseStill({ id: 4, slug: "deadlift" })?.src, "/exercises/kettlebell-deadlift.jpg");
  assert.equal(exerciseStill({ id: 99, slug: "half-get-up" }), undefined);
  assert.equal(exerciseStill({ id: 53, slug: "bottoms-up-carry" })?.src, "/exercises/bottoms-up-carry.jpg");
  assert.equal(exerciseStill({ id: 57, slug: "calf-raise" }), undefined);
  assert.equal(exerciseStill({ id: 1005, slug: "staggered-stance-romanian-deadlift" })?.src, "/exercises/staggered-stance-romanian-deadlift.jpg");
  assert.equal(exerciseStill({ id: 1007, slug: "heel-elevated-goblet-squat" }), undefined);
  assert.equal(exerciseStill({ id: 1014, slug: "batwing-row" }), undefined);
  assert.equal(exerciseStill({ id: 1016, slug: "arm-bar" })?.src, "/exercises/arm-bar.jpg");
  assert.equal(exerciseStill({ id: 1018, slug: "goblet-march" })?.src, "/exercises/goblet-march.jpg");
  assert.equal(exerciseStill({ id: 1021, slug: "side-plank-row" }), undefined);
  assert.equal(exerciseStill({ id: 1024, slug: "double-kettlebell-swing" }), undefined);
  assert.equal(exerciseStill({ id: 1026, slug: "kettlebell-hike" }), undefined);
  assert.equal(exerciseStill({ id: 1028, slug: "half-snatch" })?.src, "/exercises/half-snatch.jpg");
  assert.equal(exerciseStill({ id: 1029, slug: "push-jerk" })?.src, "/exercises/push-jerk.jpg");
  assert.equal(exerciseStill({ id: 1032, slug: "goblet-thruster" }), undefined);
  assert.equal(exerciseStill({ id: 1039, slug: "crossover-step-up" }), undefined);
  assert.equal(exerciseStill({ id: 1040, slug: "single-arm-overhead-squat" })?.src, "/exercises/single-arm-overhead-squat.jpg");
  assert.equal(exerciseStill({ id: 1041, slug: "rack-and-suitcase-carry" }), undefined);
});
