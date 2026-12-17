import {
  alignTargets, isEmomPace, maxMinutes, normalizeTarget, type WorkoutDraft,
} from "./draft.ts";
import { intervalSchedule, isIntervalSettings } from "./intervals.ts";

export const maxSavedNameLength = 80;
export const maxSavedDescriptionLength = 160;
export const maxSavedExerciseCount = 256;
export const savedWorkoutColumns = "id,name,description,exercise_ids,exercise_targets,timer_mode,duration_seconds,work_seconds,rest_seconds,rounds,emom_pace,created_at,is_public";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const descriptionControls = /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/;

export type SavedWorkout = {
  id: string;
  name: string;
  description: string;
  draft: WorkoutDraft;
  createdAt: string;
  isPublic: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isWorkoutId(value: unknown): value is string {
  return typeof value === "string" && uuid.test(value);
}

export function parseSavedDraft(value: unknown): WorkoutDraft | undefined {
  if (!isRecord(value)) return;
  const { version, mode, durationSeconds, exerciseIds, intervals, emomPace, targets } = value;
  if (version !== 4 || (mode !== "emom" && mode !== "countdown" && mode !== "intervals")
    || typeof durationSeconds !== "number" || !Number.isInteger(durationSeconds) || durationSeconds < 1
    || durationSeconds > maxMinutes * 60 || !Array.isArray(exerciseIds) || exerciseIds.length > maxSavedExerciseCount
    || !exerciseIds.every((id: unknown) => typeof id === "number" && Number.isInteger(id) && id > 0 && id <= 2_147_483_647)
    || new Set(exerciseIds).size !== exerciseIds.length || !isIntervalSettings(intervals)
    || !isEmomPace(emomPace) || !Array.isArray(targets) || targets.length !== exerciseIds.length
    || !targets.every((target) => normalizeTarget(target) !== undefined)) return;
  if (mode === "emom" && (!exerciseIds.length || durationSeconds % 60 !== 0)) return;
  if (mode === "intervals" && !intervalSchedule(intervals, exerciseIds.length)) return;
  const { workSeconds, restSeconds, rounds } = intervals;
  return {
    version: 4,
    mode,
    durationSeconds,
    exerciseIds,
    emomPace,
    targets: alignTargets(exerciseIds, targets.map((target) => normalizeTarget(target) ?? "")),
    intervals: { workSeconds, restSeconds, rounds },
  };
}

/** Blank is allowed. A missing value stays blank. Anything else invalid is undefined. */
export function parseSavedDescription(value: unknown): string | undefined {
  if (value == null) return "";
  if (typeof value !== "string") return;
  const description = value.trim().replace(/\s+/g, " ");
  if (!description) return "";
  if ([...description].length > maxSavedDescriptionLength || descriptionControls.test(description)) return;
  return description;
}

/** A workout the owner already has is revised in place, even when the free plan is full. */
export function savedWorkoutWriteMode(ownsWorkout: boolean, canSaveAnother: boolean) {
  if (ownsWorkout) return "update" as const;
  if (!canSaveAnother) return "limit" as const;
  return "create" as const;
}

export function savedWorkoutRecord(name: string, description: string, draft: WorkoutDraft, isPublic: boolean) {
  return {
    name,
    description,
    exercise_ids: draft.exerciseIds,
    exercise_targets: draft.targets,
    timer_mode: draft.mode,
    duration_seconds: draft.durationSeconds,
    work_seconds: draft.intervals.workSeconds,
    rest_seconds: draft.intervals.restSeconds,
    rounds: draft.intervals.rounds,
    emom_pace: draft.emomPace === "fullMinute" ? "full_minute" : "reps" as const,
    is_public: isPublic,
  };
}

export function parseWorkoutRequest(value: unknown) {
  if (!isRecord(value) || !isWorkoutId(value.id) || typeof value.name !== "string") return;
  const name = value.name.trim();
  const description = parseSavedDescription(value.description);
  const draft = parseSavedDraft(value.draft);
  if (description === undefined || !name || name.length > maxSavedNameLength || /[\u0000-\u001f\u007f]/.test(name) || !draft) return;
  return { id: value.id.toLowerCase(), name, description, draft };
}

export function toSavedWorkout(row: unknown): SavedWorkout | undefined {
  if (!isRecord(row) || typeof row.created_at !== "string" || !Number.isFinite(Date.parse(row.created_at))) return;
  const exerciseIds = Array.isArray(row.exercise_ids) ? row.exercise_ids : [];
  const fields = parseWorkoutRequest({
    id: row.id,
    name: row.name,
    draft: {
      version: 4,
      mode: row.timer_mode,
      exerciseIds,
      durationSeconds: row.duration_seconds,
      intervals: { workSeconds: row.work_seconds, restSeconds: row.rest_seconds, rounds: row.rounds },
      emomPace: row.emom_pace === "full_minute" ? "fullMinute" : "reps",
      targets: Array.isArray(row.exercise_targets) && row.exercise_targets.length === exerciseIds.length
        ? row.exercise_targets
        : alignTargets(exerciseIds, undefined),
    },
  });
  const description = parseSavedDescription(row.description);
  if (!fields || description === undefined) return;
  return { ...fields, description, createdAt: row.created_at, isPublic: row.is_public === true };
}

