import { defaultIntervals, isIntervalSettings, type IntervalSettings } from "./intervals.ts";

export const draftKey = "iron-intent.workout-draft";
export const minMinutes = 1;
export const maxMinutes = 120;
export const sessionPresets = [20, 30] as const;
export const maxTargetLength = 40;

type FixedMode = "emom" | "countdown";
export type TimerMode = FixedMode | "intervals";
export type EmomPace = "reps" | "fullMinute";

export type WorkoutDraft = {
  version: 4;
  mode: TimerMode;
  durationSeconds: number;
  intervals: IntervalSettings;
  emomPace: EmomPace;
  exerciseIds: readonly number[];
  /** Parallel to exerciseIds. Empty string means no prescription. */
  targets: readonly string[];
};

export const defaultDraft: WorkoutDraft = {
  version: 4,
  mode: "emom",
  durationSeconds: 20 * 60,
  intervals: defaultIntervals,
  emomPace: "reps",
  exerciseIds: [],
  targets: [],
};

type DraftStorage = Pick<Storage, "getItem" | "setItem">;
type GetStorage = () => DraftStorage;
export type DraftStorageState = "loading" | "saved" | "temporary" | "invalid";

export function parseDuration(value: string) {
  const minutes = Number(value);
  return /^\d+$/.test(value) && Number.isInteger(minutes) && minutes >= minMinutes && minutes <= maxMinutes
    ? minutes : undefined;
}

function validDuration(mode: FixedMode, seconds: number) {
  return Number.isInteger(seconds) && seconds >= 1 && seconds <= maxMinutes * 60
    && (mode === "countdown" || seconds % 60 === 0);
}

export function parseTimerDuration(mode: FixedMode, minutesText: string, secondsText: string) {
  if (mode === "emom") {
    const minutes = parseDuration(minutesText);
    return minutes === undefined ? undefined : minutes * 60;
  }
  if (!/^\d*$/.test(minutesText) || !/^\d*$/.test(secondsText)
    || (!minutesText && !secondsText) || Number(secondsText) > 59) return undefined;
  const duration = Number(minutesText) * 60 + Number(secondsText);
  return validDuration(mode, duration) ? duration : undefined;
}

export function isEmomPace(value: unknown): value is EmomPace {
  return value === "reps" || value === "fullMinute";
}

/** Split a stored target into the amount and the words that follow it. */
export function splitTarget(value: string): { amount: string; unit: string } {
  const match = value.trim().match(/^(\d{1,3})\s+(.+)$/);
  return match ? { amount: String(Number(match[1])), unit: match[2] } : { amount: "", unit: "reps" };
}

/** Store a number with its unit, or blank when the amount is cleared. */
export function composeTarget(amount: string, unit: string) {
  if (!/^\d{1,3}$/.test(amount)) return "";
  const suffix = unit.trim() || "reps";
  return `${Number(amount)} ${suffix}`.slice(0, maxTargetLength);
}

export function targetUnitLabel(unit: string) {
  if (unit === "sec") return "seconds";
  if (unit === "sec per side") return "seconds per side";
  return unit;
}

/** Trim and cap length. Empty string is allowed (no prescription). */
export function normalizeTarget(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim().slice(0, maxTargetLength);
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return undefined;
  return trimmed;
}

export function alignTargets(ids: readonly number[], targets: readonly string[] | undefined): string[] {
  return ids.map((_, index) => {
    const normalized = normalizeTarget(targets?.[index] ?? "");
    return normalized ?? "";
  });
}

export function showExerciseTargets(draft: Pick<WorkoutDraft, "mode" | "emomPace">) {
  if (draft.mode === "intervals") return false;
  if (draft.mode === "emom" && draft.emomPace === "fullMinute") return false;
  return true;
}

/** For time and rep-based EMOM need a number on every exercise. Other formats hide those boxes. */
export function hasRequiredTargets(draft: Pick<WorkoutDraft, "mode" | "emomPace" | "exerciseIds" | "targets">) {
  if (!showExerciseTargets(draft)) return true;
  return draft.exerciseIds.every((_, index) => {
    const amount = Number(splitTarget(draft.targets[index] ?? "").amount);
    return Number.isInteger(amount) && amount >= 1;
  });
}

function validIdList(ids: unknown): ids is number[] {
  return Array.isArray(ids)
    && ids.every((id) => typeof id === "number" && Number.isSafeInteger(id) && id > 0);
}

function upgradeDraft(mode: TimerMode, durationSeconds: number, intervals: IntervalSettings, exerciseIds: number[], emomPace: EmomPace = "reps", targets?: readonly string[]): WorkoutDraft {
  const uniqueIds = [...new Set(exerciseIds)];
  return {
    version: 4,
    mode,
    durationSeconds,
    intervals,
    emomPace,
    exerciseIds: uniqueIds,
    targets: alignTargets(uniqueIds, targets),
  };
}

export function loadDraft(getStorage: GetStorage): { draft: WorkoutDraft; storage: DraftStorageState } {
  let raw: string | null;
  try {
    raw = getStorage().getItem(draftKey);
  } catch {
    return { draft: defaultDraft, storage: "temporary" };
  }
  if (raw === null) return { draft: defaultDraft, storage: "saved" };

  try {
    const stored = JSON.parse(raw);
    if (!validIdList(stored?.exerciseIds)) {
      return { draft: defaultDraft, storage: "invalid" };
    }

    if (stored.version === 1 && typeof stored.durationMinutes === "number" && parseDuration(String(stored.durationMinutes)) !== undefined) {
      return {
        draft: upgradeDraft("emom", stored.durationMinutes * 60, defaultIntervals, stored.exerciseIds),
        storage: "saved",
      };
    }

    if (stored.version === 2 && (stored.mode === "emom" || stored.mode === "countdown")
      && typeof stored.durationSeconds === "number" && validDuration(stored.mode, stored.durationSeconds)) {
      return {
        draft: upgradeDraft(stored.mode, stored.durationSeconds, defaultIntervals, stored.exerciseIds),
        storage: "saved",
      };
    }

    if (stored.version === 3 && (stored.mode === "emom" || stored.mode === "countdown" || stored.mode === "intervals")
      && typeof stored.durationSeconds === "number" && validDuration(stored.mode === "emom" ? "emom" : "countdown", stored.durationSeconds)
      && isIntervalSettings(stored.intervals)) {
      const { workSeconds, restSeconds, rounds } = stored.intervals;
      return {
        draft: upgradeDraft(stored.mode, stored.durationSeconds, { workSeconds, restSeconds, rounds }, stored.exerciseIds),
        storage: "saved",
      };
    }

    if (stored.version === 4 && (stored.mode === "emom" || stored.mode === "countdown" || stored.mode === "intervals")
      && typeof stored.durationSeconds === "number" && validDuration(stored.mode === "emom" ? "emom" : "countdown", stored.durationSeconds)
      && isIntervalSettings(stored.intervals) && isEmomPace(stored.emomPace)
      && Array.isArray(stored.targets) && stored.targets.length === stored.exerciseIds.length
      && stored.targets.every((target: unknown) => normalizeTarget(target) !== undefined)) {
      const { workSeconds, restSeconds, rounds } = stored.intervals;
      return {
        draft: upgradeDraft(
          stored.mode,
          stored.durationSeconds,
          { workSeconds, restSeconds, rounds },
          stored.exerciseIds,
          stored.emomPace,
          stored.targets.map((target: string) => normalizeTarget(target) ?? ""),
        ),
        storage: "saved",
      };
    }

    return { draft: defaultDraft, storage: "invalid" };
  } catch {
    return { draft: defaultDraft, storage: "invalid" };
  }
}

export function persistDraft(getStorage: GetStorage, draft: WorkoutDraft): DraftStorageState {
  try {
    getStorage().setItem(draftKey, JSON.stringify(draft));
    return "saved";
  } catch {
    return "temporary";
  }
}

export function moveExercise(ids: readonly number[], from: number, direction: -1 | 1) {
  const to = from + direction;
  if (from < 0 || from >= ids.length || to < 0 || to >= ids.length) return ids;
  const reordered = [...ids];
  [reordered[from], reordered[to]] = [reordered[to], reordered[from]];
  return reordered;
}

export function moveTargets(targets: readonly string[], from: number, direction: -1 | 1) {
  const to = from + direction;
  if (from < 0 || from >= targets.length || to < 0 || to >= targets.length) return targets;
  const reordered = [...targets];
  [reordered[from], reordered[to]] = [reordered[to], reordered[from]];
  return reordered;
}
