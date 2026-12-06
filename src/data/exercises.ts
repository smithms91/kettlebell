import "server-only";
import { readCatalogConfig } from "./catalog-source-config";
import { filtersFromSource } from "./exercise-filters";
import { exerciseReviewRows } from "./exercise-review-rows";
import { candidateInfo } from "./review-candidates";
import { sampleExercises } from "./sample-exercises";
import { createSupabaseExerciseSource } from "./supabase-exercises";
import type { Exercise, ExerciseFixture, ExerciseSource, ExerciseSummary } from "./exercise-types";

const fixtureById = new Map<number, ExerciseFixture>(Object.values(sampleExercises).map((exercise) => [exercise.id, exercise]));
const records: readonly Exercise[] = exerciseReviewRows.map((row) => {
  const { source: _source, ...candidate } = candidateInfo(row, fixtureById.get(row.id));
  return {
    ...candidate,
    ...filtersFromSource(row),
    primaryMuscles: row.primaryMuscles,
    secondaryMuscles: row.secondaryMuscles,
    movementTags: row.movementTags,
    activityTags: row.activityTags,
    reviewCandidate: { overlapping: row.id === 5 || row.id === 44 },
  };
});
const summaries: readonly ExerciseSummary[] = records.map(
  ({ cues: _cues, primaryMuscles: _primary, secondaryMuscles: _secondary,
    movementTags: _movement, activityTags: _activity, reviewCandidate: _candidate, ...summary }) => summary,
);

const fixtures: ExerciseSource = {
  mode: "fixtures",
  async list() {
    return summaries;
  },
  async find(slug) {
    return records.find((exercise) => exercise.slug === slug);
  },
};

export function getExerciseSource(): ExerciseSource {
  const config = readCatalogConfig(process.env);
  return config.mode === "fixtures" ? fixtures : createSupabaseExerciseSource(config);
}
