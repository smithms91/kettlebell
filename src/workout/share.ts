import { parseSavedDraft, type SavedWorkout } from "./saved-workout.ts";
import type { SessionMode, SessionOutcome, SessionSource } from "./history.ts";

export const shareTokenPattern = /^[A-Za-z0-9_-]{43}$/;

export type ShareKind = "saved_workout" | "history_session";

export type ShareRequest =
  | { kind: "saved_workout"; id: string }
  | { kind: "history_session"; id: number };

export type SharedWorkout = {
  kind: "saved_workout";
  name: string;
  /** Present when the share payload includes the saved workout id, so the owner can favorite it. */
  id?: string;
  draft: SavedWorkout["draft"];
};

export type SharedSession = {
  kind: "history_session";
  name: string;
  source: SessionSource;
  outcome: SessionOutcome;
  elapsedSeconds: number;
  completedAt: string;
  mode: SessionMode;
  durationSeconds: number;
  workSeconds: number;
  restSeconds: number;
  rounds: number;
  exerciseNames: string[];
};

export type SharedItem = SharedWorkout | SharedSession;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isShareToken(value: unknown): value is string {
  return typeof value === "string" && shareTokenPattern.test(value);
}

export function parseShareRequest(value: unknown): ShareRequest | undefined {
  if (!isRecord(value)) return;
  if (value.kind === "saved_workout" && typeof value.id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.id)) {
    return { kind: "saved_workout", id: value.id.toLowerCase() };
  }
  const sessionId = typeof value.id === "number" ? value.id : typeof value.id === "string" ? Number(value.id) : Number.NaN;
  if (value.kind === "history_session" && Number.isSafeInteger(sessionId) && sessionId >= 1) {
    return { kind: "history_session", id: sessionId };
  }
}

export function sharePath(token: string) {
  return isShareToken(token) ? `/share/${token}` : undefined;
}

export function parseSharedItem(value: unknown): SharedItem | undefined {
  if (!isRecord(value) || typeof value.name !== "string") return;
  const name = value.name.trim();
  if (!name || name.length > 80 || /[\u0000-\u001f\u007f]/.test(name)) return;
  if (value.kind === "saved_workout") {
    const exerciseIds = Array.isArray(value.exercise_ids) ? value.exercise_ids : [];
    const draft = parseSavedDraft({
      version: 4,
      mode: value.timer_mode,
      durationSeconds: value.duration_seconds,
      exerciseIds,
      intervals: { workSeconds: value.work_seconds, restSeconds: value.rest_seconds, rounds: value.rounds },
      emomPace: value.emom_pace === "full_minute" ? "fullMinute" : value.emom_pace,
      targets: Array.isArray(value.exercise_targets) ? value.exercise_targets : [],
    });
    const id = typeof value.id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.id)
      ? value.id.toLowerCase()
      : undefined;
    return draft ? { kind: "saved_workout", name, draft, ...(id ? { id } : {}) } : undefined;
  }
  if (value.kind !== "history_session") return;
  const mode = value.timer_mode === "emom" || value.timer_mode === "countdown" || value.timer_mode === "intervals" || value.timer_mode === "stopwatch"
    ? value.timer_mode : undefined;
  const source = value.source === "sample" || value.source === "custom" ? value.source : undefined;
  const outcome = value.outcome === "completed" || value.outcome === "ended" ? value.outcome : undefined;
  const elapsed = value.elapsed_seconds;
  if (!mode || !source || !outcome || typeof value.completed_at !== "string" || !Number.isFinite(Date.parse(value.completed_at))) return;
  if (typeof elapsed !== "number" || !Number.isInteger(elapsed) || elapsed < 0 || elapsed > 86_400) return;
  if (!Array.isArray(value.exercise_names) || value.exercise_names.length > 256) return;
  const exerciseNames = [];
  for (const entry of value.exercise_names) {
    if (typeof entry !== "string") return;
    const exercise = entry.trim();
    if (!exercise || exercise.length > 120 || /[\u0000-\u001f\u007f]/.test(exercise)) return;
    exerciseNames.push(exercise);
  }
  const durationSeconds = value.duration_seconds;
  const workSeconds = value.work_seconds;
  const restSeconds = value.rest_seconds;
  const rounds = value.rounds;
  if (typeof durationSeconds !== "number" || !Number.isInteger(durationSeconds) || durationSeconds < 0 || durationSeconds > 7_200) return;
  if (typeof workSeconds !== "number" || !Number.isInteger(workSeconds) || workSeconds < 1 || workSeconds > 600) return;
  if (typeof restSeconds !== "number" || !Number.isInteger(restSeconds) || restSeconds < 0 || restSeconds > 600) return;
  if (typeof rounds !== "number" || !Number.isInteger(rounds) || rounds < 1 || rounds > 100) return;
  return {
    kind: "history_session",
    name,
    source,
    outcome,
    elapsedSeconds: elapsed,
    completedAt: value.completed_at,
    mode,
    durationSeconds,
    workSeconds,
    restSeconds,
    rounds,
    exerciseNames,
  };
}
