export type ExerciseBasics = {
  slug: string;
  name: string;
  cues: string;
  primaryMuscles: readonly string[];
  secondaryMuscles: readonly string[];
};

export type BodyFocus = "lower-body" | "upper-body" | "core" | "full-body";
export type TrainingGoal = "strength" | "power" | "conditioning" | "grip" | "stability" | "mobility";
export type SportContext = "running" | "golf" | "hockey" | "skiing" | "skating" | "climbing";
export type MovementPattern = "hinge" | "squat" | "pull" | "push" | "carry" | "lunge" | "brace" | "other";
export type SourceCategory = "Lower body" | "Upper body" | "Core & stability" | "Full body & conditioning"
  | "Athletic & lateral movement" | "Grip, strength & accessories";

export type ExerciseReviewRow = {
  id: number;
  name: string;
  category: SourceCategory;
  primaryMuscles: readonly string[];
  secondaryMuscles: readonly string[];
  activityTags: readonly string[];
  movementTags: readonly string[];
  keep: string;
  notes: string;
};

export type ExerciseSummary = {
  id: number;
  slug: string;
  name: string;
  aliases: readonly string[];
  summary?: string;
  level?: "Beginner" | "Intermediate";
  pattern: MovementPattern;
  bodyFocus: readonly BodyFocus[];
  category: SourceCategory;
  searchTags: readonly string[];
  goals: readonly TrainingGoal[];
  sports: readonly SportContext[];
};

export type Exercise = ExerciseSummary & {
  cues?: string;
  primaryMuscles: readonly string[];
  secondaryMuscles: readonly string[];
  movementTags: readonly string[];
  activityTags: readonly string[];
  reviewCandidate?: { overlapping: boolean };
};

export type ExerciseFixture = Pick<ExerciseSummary, "slug" | "name" | "aliases" | "summary" | "level" | "pattern" | "bodyFocus"> & {
  id: number;
  cues: string;
};

export interface ExerciseSource {
  mode: "fixtures" | "supabase";
  list(): Promise<readonly ExerciseSummary[]>;
  find(slug: string): Promise<Exercise | undefined>;
}
