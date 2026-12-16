import { isPublicId } from "../auth/public-id.ts";
import { isWorkoutId, parseSavedDescription, parseSavedDraft } from "./saved-workout.ts";
import type { WorkoutDraft } from "./draft";

export type CommunityWorkout = {
  workoutId: string;
  publicId: string;
  author: string | null;
  name: string;
  description: string;
  exerciseIds: number[];
  targets: string[];
  mode: WorkoutDraft["mode"];
  durationSeconds: number;
  workSeconds: number;
  restSeconds: number;
  rounds: number;
  emomPace: WorkoutDraft["emomPace"];
};

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function ids(value: unknown): number[] | undefined {
  if (!Array.isArray(value) || value.length > 256) return;
  const exerciseIds: number[] = [];
  for (const item of value) {
    if (typeof item !== "number" || !Number.isInteger(item) || item < 1) return;
    exerciseIds.push(item);
  }
  return exerciseIds;
}

/** Keeps the public workout fields. Account ids and emails are not part of this payload. */
export function readCommunityWorkout(value: unknown): CommunityWorkout | undefined {
  if (!record(value) || !isWorkoutId(value.workoutId) || !isPublicId(value.publicId)) return;
  const exerciseIds = ids(value.exerciseIds);
  const targets = Array.isArray(value.targets) ? value.targets : [];
  if (!exerciseIds || targets.length !== exerciseIds.length || targets.some((target) => typeof target !== "string")) return;
  const name = typeof value.name === "string" ? value.name.trim() : "";
  const mode = value.mode;
  const durationSeconds = value.durationSeconds;
  const workSeconds = value.workSeconds;
  const restSeconds = value.restSeconds;
  const rounds = value.rounds;
  if (!name || name.length > 80) return;
  if (mode !== "emom" && mode !== "countdown" && mode !== "intervals") return;
  if (typeof durationSeconds !== "number" || typeof workSeconds !== "number" || typeof restSeconds !== "number" || typeof rounds !== "number") return;
  const author = typeof value.author === "string" && value.author.trim() ? value.author.trim() : null;
  const draft = parseSavedDraft({
    version: 4,
    mode,
    durationSeconds,
    exerciseIds,
    intervals: { workSeconds, restSeconds, rounds },
    emomPace: value.emomPace === "full_minute" || value.emomPace === "fullMinute" ? "fullMinute" : "reps",
    targets,
  });
  if (!draft) return;
  return {
    workoutId: value.workoutId.toLowerCase(),
    publicId: value.publicId,
    author,
    name,
    description: parseSavedDescription(value.description) ?? "",
    exerciseIds: [...draft.exerciseIds],
    targets: [...draft.targets],
    mode: draft.mode,
    durationSeconds: draft.durationSeconds,
    workSeconds: draft.intervals.workSeconds,
    restSeconds: draft.intervals.restSeconds,
    rounds: draft.intervals.rounds,
    emomPace: draft.emomPace,
  };
}

export function readCommunityWorkouts(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const workout = readCommunityWorkout(item);
    return workout ? [workout] : [];
  });
}

export type ProfileWorkoutLink = {
  workoutId: string;
  name: string;
  formatLabel: string | null;
  exerciseIds: number[];
  targets: string[];
};

function listedIds(value: unknown): number[] | undefined {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 256) return;
  const exerciseIds: number[] = [];
  for (const item of value) {
    if (typeof item !== "number" || !Number.isInteger(item) || item < 1 || item > 2_147_483_647) return;
    exerciseIds.push(item);
  }
  return exerciseIds;
}

function listedTargets(value: unknown, count: number): string[] | undefined {
  if (value === undefined) return Array.from({ length: count }, () => "");
  if (!Array.isArray(value) || value.length !== count) return;
  const targets: string[] = [];
  for (const item of value) {
    if (typeof item !== "string" || item.length > 80 || /[\u0000-\u001f\u007f]/.test(item)) return;
    targets.push(item.trim());
  }
  return targets;
}

function listedFormat(item: Record<string, unknown>) {
  if (item.mode === "emom") return "EMOM";
  if (item.mode === "countdown") return "For time";
  const work = item.workSeconds;
  const rest = item.restSeconds;
  const rounds = item.rounds;
  if (item.mode === "intervals"
    && typeof work === "number" && Number.isInteger(work) && work >= 1 && work <= 600
    && typeof rest === "number" && Number.isInteger(rest) && rest >= 0 && rest <= 600
    && typeof rounds === "number" && Number.isInteger(rounds) && rounds >= 1 && rounds <= 100) {
    return `Work/rest · ${work}s on / ${rest}s off · ${rounds} ${rounds === 1 ? "round" : "rounds"}`;
  }
  return null;
}

/** Public workouts listed on a profile. Private saves are not part of this payload. */
export function readProfileWorkouts(value: unknown): ProfileWorkoutLink[] {
  if (!Array.isArray(value)) return [];
  const links: ProfileWorkoutLink[] = [];
  for (const item of value) {
    if (!record(item) || !isWorkoutId(item.workoutId)) continue;
    const name = typeof item.name === "string" ? item.name.trim() : "";
    if (!name || name.length > 80 || /[\u0000-\u001f\u007f]/.test(name)) continue;
    const exerciseIds = listedIds(item.exerciseIds);
    const targets = exerciseIds ? listedTargets(item.targets, exerciseIds.length) : undefined;
    links.push({
      workoutId: item.workoutId.toLowerCase(),
      name,
      formatLabel: listedFormat(item),
      exerciseIds: exerciseIds && targets ? exerciseIds : [],
      targets: exerciseIds && targets ? targets : [],
    });
    if (links.length === 24) break;
  }
  return links;
}

export function draftFromCommunity(workout: CommunityWorkout): WorkoutDraft {
  return {
    version: 4,
    mode: workout.mode,
    durationSeconds: workout.durationSeconds,
    exerciseIds: workout.exerciseIds,
    intervals: { workSeconds: workout.workSeconds, restSeconds: workout.restSeconds, rounds: workout.rounds },
    emomPace: workout.emomPace,
    targets: workout.targets,
  };
}
