import assert from "node:assert/strict";
import test from "node:test";
import {
  emptyFilters, exerciseHref, filterExercises, filtersFromSource, paginateExercises, readCatalogView,
  readFilters, readPageFilters,
} from "../src/data/exercise-filters.ts";
import { exerciseReviewRows } from "../src/data/exercise-review-rows.ts";
import { candidateInfo } from "../src/data/review-candidates.ts";
import { sampleExercises } from "../src/data/sample-exercises.ts";

const fixtures = new Map(Object.values(sampleExercises).map((exercise) => [exercise.id, exercise]));
const exercises = exerciseReviewRows.map((row) => ({ ...candidateInfo(row, fixtures.get(row.id)), ...filtersFromSource(row) }));
const matches = (filters) => filterExercises(exercises, { ...emptyFilters, ...filters }).map(({ slug }) => slug);

test("blank search returns all 60 candidates with unique IDs and slugs", () => {
  const slugs = matches({ query: "\n  " });
  assert.equal(slugs.length, 60);
  assert.equal(new Set(slugs).size, slugs.length);
  assert.deepEqual(exercises.map(({ id }) => id), Array.from({ length: 60 }, (_, i) => i + 1));
  assert.equal(new Set(exercises.map(({ source }) => source.category)).size, 6);
});

test("near-duplicate candidates retain distinct IDs and do not receive invented cues", () => {
  const nearDuplicates = exercises.filter(({ id }) => id === 5 || id === 44);
  assert.deepEqual(nearDuplicates.map(({ slug }) => slug), ["single-leg-romanian-deadlift", "single-leg-deadlift"]);
  assert.ok(nearDuplicates.every(({ cues, source }) => !cues && !source.keep && !source.notes));
  assert.equal(exercises.filter(({ cues }) => cues).length, 13);
  assert.equal(
    exercises.find(({ id }) => id === 26)?.cues,
    "One leg goes down and the arms go overhead, then back up is 1 rep. Swap legs on the next reps. The still shows both hands on the bell and both feet up.",
  );
  assert.deepEqual(exercises[4].source.activityTags, ["Golf", "hockey", "figure skating", "skiing", "running"]);
  assert.ok(matches({ query: "figure skating" }).includes("single-leg-romanian-deadlift"));
});

test("searches descriptions and aliases regardless of casing and punctuation", () => {
  assert.deepEqual(matches({ query: "KB rDl" }), ["romanian-deadlift"]);
  assert.deepEqual(matches({ query: "farmer’s WALK" }), ["farmers-carry"]);
  assert.deepEqual(matches({ query: "bell stacked" }), ["single-arm-floor-press"]);
});

test("combines any selected values in a facet and requires every active facet", () => {
  const combined = matches({ body: ["full-body", "core"], goal: ["power", "grip"], sport: ["golf", "hockey"] });
  assert.ok(combined.includes("two-hand-swing") && combined.includes("suitcase-carry") && combined.includes("farmers-carry"));
  assert.ok(!combined.includes("single-arm-row") && !combined.includes("cossack-squat"));
  assert.deepEqual(matches({ query: "swing", body: ["lower-body"], goal: ["grip"] }), []);
  assert.deepEqual(matches({ query: "not-an-exercise" }), []);
});

test("sport and training goal filters use explicit source tags without adding inferred tags", () => {
  assert.deepEqual(filtersFromSource(exerciseReviewRows[15]), { goals: ["strength"], sports: ["golf", "climbing"] });
  assert.deepEqual(matches({ goal: ["mobility"], sport: ["skiing"] }), ["lateral-lunge", "cossack-squat"]);
});

test("round-trips filter links and ignores unknown or repeated facet values", () => {
  const filters = readPageFilters({ q: "KB swing", body: ["core", "unknown", "core"], sport: ["hockey", "golf"], ignored: "1" });
  const url = new URL(exerciseHref("/exercises", filters), "https://example.test");
  assert.deepEqual(filters, { query: "KB swing", body: ["core"], goal: [], sport: ["golf", "hockey"] });
  assert.deepEqual(readFilters(url.searchParams), filters);
  assert.equal(readPageFilters({ q: "x".repeat(150) }).query.length, 100);
});

test("paginates catalog results and keeps page size in shareable links", () => {
  const items = Array.from({ length: 45 }, (_, index) => index + 1);
  assert.deepEqual(paginateExercises(items, { page: 2, pageSize: 20 }), {
    items: items.slice(20, 40), page: 2, pageCount: 3, start: 20, end: 40, total: 45,
  });
  assert.equal(paginateExercises(items, { page: 9, pageSize: 20 }).page, 3);
  assert.deepEqual(readCatalogView(new URLSearchParams("q=swing&per=10&page=2")), {
    query: "swing", body: [], goal: [], sport: [], page: 2, pageSize: 10,
  });
  assert.deepEqual(readCatalogView(new URLSearchParams("per=999&page=0")), {
    query: "", body: [], goal: [], sport: [], page: 1, pageSize: 20,
  });
  assert.equal(exerciseHref("/exercises", { query: "swing", body: [], goal: [], sport: [] }, { page: 2, pageSize: 50 }), "/exercises?q=swing&per=50&page=2");
  assert.equal(exerciseHref("/exercises", emptyFilters, { page: 1, pageSize: 20 }), "/exercises");
});
