import type { BodyFocus, ExerciseFixture, ExerciseReviewRow, MovementPattern } from "./exercise-types";

const focusByCategory: Record<ExerciseReviewRow["category"], readonly BodyFocus[]> = {
  "Lower body": ["lower-body"],
  "Upper body": ["upper-body"],
  "Core & stability": ["core"],
  "Full body & conditioning": ["full-body"],
  "Athletic & lateral movement": ["full-body"],
  "Grip, strength & accessories": ["upper-body"],
};

const focusOverrides: Readonly<Record<number, readonly BodyFocus[]>> = {
  41: ["lower-body"], 42: ["lower-body"], 43: ["lower-body"], 44: ["lower-body"],
  45: ["lower-body", "core"], 46: ["core"], 47: ["core"], 48: ["lower-body", "core"],
  49: ["lower-body", "core"], 50: ["upper-body"],
  57: ["lower-body"], 58: ["lower-body"], 59: ["lower-body"], 60: ["lower-body"],
};

const patternMatches: readonly (readonly [MovementPattern, RegExp])[] = [
  ["carry", /^carry$/i], ["lunge", /lunge/i], ["squat", /squat/i], ["hinge", /\bhinge\b/i],
  ["push", /\bpush\b/i], ["pull", /\bpull\b/i], ["brace", /bracing|plank|core|anti-/i],
];

export function candidateInfo(row: ExerciseReviewRow, fixture?: ExerciseFixture) {
  return {
    id: row.id,
    slug: fixture?.slug ?? row.name.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    name: fixture?.name ?? row.name,
    aliases: fixture?.aliases ?? [],
    summary: fixture?.summary,
    level: fixture?.level,
    pattern: fixture?.pattern ?? patternMatches.find(([, match]) => row.movementTags.some((tag) => match.test(tag)))?.[0] ?? "other",
    bodyFocus: fixture?.bodyFocus ?? focusOverrides[row.id] ?? focusByCategory[row.category],
    category: row.category,
    searchTags: [row.name, ...row.primaryMuscles, ...row.secondaryMuscles, ...row.movementTags, ...row.activityTags],
    cues: fixture?.cues,
    source: row,
  };
}
