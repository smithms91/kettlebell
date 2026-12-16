import { parseSavedDraft, maxSavedNameLength, type SavedWorkout } from "./saved-workout.ts";
import type { WorkoutDraft } from "./draft.ts";

export const quickRepeatKey = "iron-intent.quick-repeat";

export type QuickRepeat = {
  name: string;
  draft: WorkoutDraft;
};

function cleanName(value: unknown) {
  if (typeof value !== "string") return;
  const name = value.trim();
  if (!name || name.length > maxSavedNameLength || /[\u0000-\u001f\u007f]/.test(name)) return;
  return name;
}

/** Keep a saved workout in this tab only long enough to open its player. */
export function writeQuickRepeat(storage: Pick<Storage, "setItem">, repeat: QuickRepeat) {
  storage.setItem(quickRepeatKey, JSON.stringify({ name: repeat.name, draft: repeat.draft }));
}

export function readQuickRepeat(storage: Pick<Storage, "getItem">): QuickRepeat | undefined {
  let raw: string | null;
  try {
    raw = storage.getItem(quickRepeatKey);
  } catch {
    return;
  }
  if (!raw) return;
  try {
    const value = JSON.parse(raw);
    const name = cleanName(value?.name);
    const draft = parseSavedDraft(value?.draft);
    return name && draft ? { name, draft } : undefined;
  } catch {
    return;
  }
}

export function quickRepeatFromSaved(workout: Pick<SavedWorkout, "name" | "draft">): QuickRepeat {
  return { name: workout.name, draft: workout.draft };
}
