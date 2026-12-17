import { safeReturnPath } from "../auth/config.ts";
import { normalizeTarget } from "./draft.ts";
import { defaultIntervals } from "./intervals.ts";
import { isWorkoutId } from "./saved-workout.ts";

export const pendingSessionStorageKey = "kettlebell-pending-session";
export const resumeSessionParam = "resumeSession";

export const maxHistoryNameLength = 80;
export const maxExerciseNameLength = 120;
const maxElapsedSeconds = 86_400;
const maxDurationSeconds = 7_200;

export type SessionSource = "sample" | "custom";
export type SessionOutcome = "completed" | "ended";
export type SessionMode = "emom" | "countdown" | "intervals" | "stopwatch";

export type SessionLog = {
  clientId: string;
  name: string;
  source: SessionSource;
  exerciseIds: number[];
  exerciseNames: string[];
  mode: SessionMode;
  durationSeconds: number;
  workSeconds: number;
  restSeconds: number;
  rounds: number;
  emomPace: "reps" | "full_minute";
  targets: string[];
  outcome: SessionOutcome;
  elapsedSeconds: number;
};

type SessionPlan =
  | { mode: "emom"; totalMinutes: number }
  | { mode: "countdown"; totalSeconds: number }
  | { mode: "stopwatch"; rounds: number }
  | { mode: "intervals"; schedule: { rounds: number; workMs: number; restMs: number; durationMs: number } };

export function sessionContext(
  name: string,
  source: SessionSource,
  sequence: readonly { key: string | number; name: string; target?: string }[],
  exerciseIds: readonly number[],
  plan: SessionPlan,
  emomPace: "reps" | "fullMinute",
): SessionContext {
  const exerciseNames = sequence.map((exercise) => exercise.name);
  const keyed = sequence.every((exercise) => typeof exercise.key === "number" && Number.isInteger(exercise.key) && exercise.key > 0);
  const ids = keyed ? sequence.map((exercise) => Number(exercise.key))
    : exerciseIds.length === exerciseNames.length ? [...exerciseIds] : [];
  const intervals = plan.mode === "intervals";
  return {
    name,
    source,
    exerciseIds: ids,
    exerciseNames,
    mode: plan.mode,
    durationSeconds: plan.mode === "emom" ? plan.totalMinutes * 60
      : plan.mode === "countdown" ? plan.totalSeconds
        : intervals ? plan.schedule.durationMs / 1000 : 0,
    workSeconds: intervals ? plan.schedule.workMs / 1000 : defaultIntervals.workSeconds,
    restSeconds: intervals ? plan.schedule.restMs / 1000 : defaultIntervals.restSeconds,
    rounds: intervals ? plan.schedule.rounds : plan.mode === "stopwatch" ? plan.rounds : defaultIntervals.rounds,
    emomPace,
    targets: sequence.map((exercise) => normalizeTarget(exercise.target ?? "") ?? ""),
  };
}

export type SessionContext = {
  name: string;
  source: SessionSource;
  exerciseIds: readonly number[];
  exerciseNames: readonly string[];
  mode: SessionMode;
  durationSeconds: number;
  workSeconds: number;
  restSeconds: number;
  rounds: number;
  emomPace: "reps" | "fullMinute";
  targets: string[];
};

export type HistorySession = {
  id: number;
  name: string;
  source: SessionSource;
  exerciseNames: string[];
  mode: SessionMode;
  outcome: SessionOutcome;
  elapsedSeconds: number;
  completedAt: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function whole(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

function cleanName(value: unknown, max: number) {
  if (typeof value !== "string") return;
  const name = value.trim();
  if (!name || name.length > max || /[\u0000-\u001f\u007f]/.test(name)) return;
  return name;
}

function intervalDuration(rounds: number, exerciseCount: number, workSeconds: number, restSeconds: number) {
  return rounds * Math.max(1, exerciseCount) * (workSeconds + restSeconds) - restSeconds;
}

export function parseSessionLog(value: unknown): SessionLog | undefined {
  if (!isRecord(value) || !isWorkoutId(value.clientId)) return;
  const name = cleanName(value.name, maxHistoryNameLength);
  const source = value.source === "sample" || value.source === "custom" ? value.source : undefined;
  const mode = value.mode === "emom" || value.mode === "countdown" || value.mode === "intervals" || value.mode === "stopwatch"
    ? value.mode : undefined;
  const outcome = value.outcome === "completed" || value.outcome === "ended" ? value.outcome : undefined;
  const pace = value.emomPace === "fullMinute" || value.emomPace === "full_minute" ? "full_minute"
    : value.emomPace === "reps" ? "reps" : undefined;
  if (!name || !source || !mode || !outcome || !pace) return;
  if (!Array.isArray(value.exerciseNames) || value.exerciseNames.length > 256) return;
  const exerciseNames = [];
  for (const entry of value.exerciseNames) {
    const exercise = cleanName(entry, maxExerciseNameLength);
    if (!exercise) return;
    exerciseNames.push(exercise);
  }
  if (!Array.isArray(value.exerciseIds) || value.exerciseIds.length > 256) return;
  if (!value.exerciseIds.every((id) => typeof id === "number" && Number.isInteger(id) && id > 0 && id <= 2_147_483_647)) return;
  if (value.exerciseIds.length && value.exerciseIds.length !== exerciseNames.length) return;
  const { durationSeconds, workSeconds, restSeconds, rounds, elapsedSeconds } = value;
  if (!whole(workSeconds, 1, 600) || !whole(restSeconds, 0, 600) || !whole(rounds, 1, 100)
    || !whole(elapsedSeconds, 0, maxElapsedSeconds) || !whole(durationSeconds, 0, maxDurationSeconds)) return;
  if (mode === "emom" && (durationSeconds < 60 || durationSeconds % 60 !== 0 || !exerciseNames.length)) return;
  if (mode === "countdown" && durationSeconds < 1) return;
  if (mode === "stopwatch" && durationSeconds !== 0) return;
  if (mode === "intervals") {
    const planned = intervalDuration(rounds, exerciseNames.length, workSeconds, restSeconds);
    if (planned > maxDurationSeconds || durationSeconds !== planned) return;
  }
  const targets = exerciseNames.map(() => "");
  if (value.targets !== undefined) {
    if (!Array.isArray(value.targets) || value.targets.length !== exerciseNames.length) return;
    for (let index = 0; index < value.targets.length; index += 1) {
      const target = normalizeTarget(value.targets[index]);
      if (target === undefined) return;
      targets[index] = target;
    }
  }
  return {
    clientId: value.clientId.toLowerCase(),
    name,
    source,
    exerciseIds: [...value.exerciseIds],
    exerciseNames,
    mode,
    durationSeconds,
    workSeconds,
    restSeconds,
    rounds,
    emomPace: pace,
    targets,
    outcome,
    elapsedSeconds,
  };
}

export function readPendingSession(raw: string | null): SessionLog | undefined {
  if (!raw) return;
  try {
    return parseSessionLog(JSON.parse(raw));
  } catch {
    return;
  }
}

/** Keep the current page after sign-in when a finished session is waiting on this tab. */
export function withResumeSession(path: string, pending: boolean) {
  if (!pending) return path;
  const url = URL.parse(path, "http://local.invalid");
  if (!url) return path;
  url.searchParams.set(resumeSessionParam, "1");
  const next = `${url.pathname}${url.search}`;
  return safeReturnPath(next) ?? path;
}

export function toHistorySession(row: unknown): HistorySession | undefined {
  if (!isRecord(row) || typeof row.completed_at !== "string" || !Number.isFinite(Date.parse(row.completed_at))) return;
  const id = typeof row.id === "number" ? row.id : Number(row.id);
  const name = cleanName(row.name, maxHistoryNameLength);
  const source = row.source === "sample" || row.source === "custom" ? row.source : undefined;
  const mode = row.timer_mode === "emom" || row.timer_mode === "countdown" || row.timer_mode === "intervals" || row.timer_mode === "stopwatch"
    ? row.timer_mode : undefined;
  const outcome = row.outcome === "completed" || row.outcome === "ended" ? row.outcome : undefined;
  if (!Number.isSafeInteger(id) || id < 1 || !name || !source || !mode || !outcome || !whole(row.elapsed_seconds, 0, maxElapsedSeconds)) return;
  if (!Array.isArray(row.exercise_names) || row.exercise_names.length > 256) return;
  const exerciseNames = [];
  for (const entry of row.exercise_names) {
    const exercise = cleanName(entry, maxExerciseNameLength);
    if (!exercise) return;
    exerciseNames.push(exercise);
  }
  return {
    id,
    name,
    source,
    exerciseNames,
    mode,
    outcome,
    elapsedSeconds: row.elapsed_seconds,
    completedAt: row.completed_at,
  };
}
