import assert from "node:assert/strict";
import test from "node:test";
import {
  catalogSlugForSample, cleanSampleTarget, draftFromSample, seedSampleDraft,
} from "../src/workout/sample-draft.ts";

test("maps sample slugs and cleans EMOM minute labels from targets", () => {
  assert.equal(catalogSlugForSample("romanian-deadlift"), "romanian-deadlift");
  assert.equal(catalogSlugForSample("goblet-reverse-lunge"), "reverse-lunge");
  assert.equal(catalogSlugForSample("goblet-march"), "walking-lunge");
  assert.equal(cleanSampleTarget("Minute 1 · 15 reps"), "15 reps");
  assert.equal(cleanSampleTarget("8 reps"), "8 reps");
});

test("builds a For time draft from a rounds-based sample", () => {
  const draft = draftFromSample(
    { minutes: 24, timer: { mode: "stopwatch", rounds: 3 } },
    [{ id: 3, target: "8 reps" }, { id: 41, target: "6 reps per side" }],
  );
  assert.deepEqual(draft, {
    version: 4,
    mode: "countdown",
    durationSeconds: 24 * 60,
    intervals: { workSeconds: 30, restSeconds: 60, rounds: 3 },
    emomPace: "reps",
    exerciseIds: [3, 41],
    targets: ["8 reps", "6 reps per side"],
  });
});

test("seeds from catalog lookups and reports missing movements", async () => {
  const workout = {
    minutes: 12,
    timer: { mode: "emom" },
    movements: [
      { exercise: { slug: "two-hand-swing", name: "Two-hand swing" }, target: "Minute 1 · 10 reps" },
      { exercise: { slug: "goblet-march", name: "Goblet march" }, target: "Minute 2 · 30 sec" },
      { exercise: { slug: "missing-move", name: "Missing move" }, target: "5 reps" },
    ],
  };
  const catalog = new Map([
    ["two-hand-swing", { id: 31, slug: "two-hand-swing" }],
    ["walking-lunge", { id: 8, slug: "walking-lunge" }],
  ]);
  const seed = await seedSampleDraft(workout, async (slug) => catalog.get(slug));
  assert.deepEqual(seed.draft.exerciseIds, [31, 8]);
  assert.deepEqual(seed.draft.targets, ["10 reps", "30 sec"]);
  assert.equal(seed.draft.mode, "emom");
  assert.deepEqual(seed.missing, ["Missing move"]);
  assert.deepEqual(seed.replaced, [{ sample: "goblet-march", catalog: "walking-lunge" }]);
});

test("keeps goblet march when that movement is published", async () => {
  const workout = {
    minutes: 12,
    timer: { mode: "emom" },
    movements: [
      { exercise: { slug: "goblet-march", name: "Goblet march" }, target: "30 sec" },
    ],
  };
  const catalog = new Map([
    ["goblet-march", { id: 1018, slug: "goblet-march" }],
    ["walking-lunge", { id: 8, slug: "walking-lunge" }],
  ]);
  const seed = await seedSampleDraft(workout, async (slug) => catalog.get(slug));
  assert.deepEqual(seed.draft.exerciseIds, [1018]);
  assert.deepEqual(seed.replaced, []);
  assert.deepEqual(seed.missing, []);
});
