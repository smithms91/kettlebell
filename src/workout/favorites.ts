import { isWorkoutId, parseWorkoutRequest, type SavedWorkout } from "./saved-workout.ts";

export const maxFavorites = 100;
const premadeSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const maxTitleLength = 120;
const maxDetailLength = 80;

export type FavoriteRequest =
  | { id: string; kind: "saved"; workoutId: string }
  | { id: string; kind: "premade"; slug: string };

export type SavedFavorite = {
  id: string;
  kind: "saved";
  createdAt: string;
  workout: SavedWorkout;
};

export type PremadeFavorite = {
  id: string;
  kind: "premade";
  createdAt: string;
  slug: string;
  title: string;
  detail?: string;
  available: boolean;
};

export type WorkoutFavorite = SavedFavorite | PremadeFavorite;

export type FavoriteRow = {
  id: string;
  kind: "saved" | "premade";
  createdAt: string;
  savedWorkoutId?: string;
  premadeSlug?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isPremadeSlug(value: unknown): value is string {
  return typeof value === "string" && value.length <= 80 && premadeSlug.test(value);
}

function cleanText(value: unknown, max: number) {
  if (typeof value !== "string") return;
  const text = value.trim();
  if (!text || text.length > max || /[\u0000-\u001f\u007f]/.test(text)) return;
  return text;
}

export function favoriteCreatedAt(value: unknown) {
  return typeof value === "string" && Number.isFinite(Date.parse(value)) ? value : undefined;
}

/** Accept a pointer to a saved workout or a pre-made slug. Rejects any other shape. */
export function parseFavoriteRequest(value: unknown): FavoriteRequest | undefined {
  if (!isRecord(value) || !isWorkoutId(value.id)) return;
  const id = value.id.toLowerCase();
  if (value.kind === "saved" && isWorkoutId(value.workoutId)) {
    return { id, kind: "saved", workoutId: value.workoutId.toLowerCase() };
  }
  if (value.kind === "premade" && isPremadeSlug(value.slug)) {
    return { id, kind: "premade", slug: value.slug };
  }
}

export function parseFavoriteRow(row: unknown): FavoriteRow | undefined {
  if (!isRecord(row) || !isWorkoutId(row.id)) return;
  const createdAt = favoriteCreatedAt(row.created_at);
  const kind = row.kind === "saved" || row.kind === "premade" ? row.kind : undefined;
  if (!createdAt || !kind) return;
  if (kind === "saved") {
    return isWorkoutId(row.saved_workout_id)
      ? { id: row.id.toLowerCase(), kind, createdAt, savedWorkoutId: row.saved_workout_id.toLowerCase() }
      : undefined;
  }
  return isPremadeSlug(row.premade_slug)
    ? { id: row.id.toLowerCase(), kind, createdAt, premadeSlug: row.premade_slug }
    : undefined;
}

export function toWorkoutFavorite(
  row: FavoriteRow,
  workout: SavedWorkout | undefined,
  premade: { title: string; detail: string } | undefined,
): WorkoutFavorite | undefined {
  if (row.kind === "saved") {
    return workout ? { id: row.id, kind: "saved", createdAt: row.createdAt, workout } : undefined;
  }
  if (!row.premadeSlug) return;
  const title = cleanText(premade?.title, maxTitleLength);
  const detail = cleanText(premade?.detail, maxDetailLength);
  return {
    id: row.id,
    kind: "premade",
    createdAt: row.createdAt,
    slug: row.premadeSlug,
    title: title ?? row.premadeSlug,
    ...(detail ? { detail } : {}),
    available: !!premade && !!title,
  };
}

export function parseFavorite(value: unknown): WorkoutFavorite | undefined {
  if (!isRecord(value) || !isWorkoutId(value.id)) return;
  const createdAt = favoriteCreatedAt(value.createdAt);
  if (!createdAt) return;
  const id = value.id.toLowerCase();
  if (value.kind === "saved") {
    if (!isRecord(value.workout)) return;
    const fields = parseWorkoutRequest({
      id: value.workout.id,
      name: value.workout.name,
      description: value.workout.description,
      draft: value.workout.draft,
    });
    const workoutCreatedAt = favoriteCreatedAt(value.workout.createdAt);
    if (!fields || !workoutCreatedAt) return;
    return {
      id,
      kind: "saved",
      createdAt,
      workout: { ...fields, createdAt: workoutCreatedAt, isPublic: value.workout.isPublic === true },
    };
  }
  if (value.kind !== "premade" || !isPremadeSlug(value.slug)) return;
  const title = cleanText(value.title, maxTitleLength) ?? value.slug;
  const detail = cleanText(value.detail, maxDetailLength);
  return {
    id,
    kind: "premade",
    createdAt,
    slug: value.slug,
    title,
    ...(detail ? { detail } : {}),
    available: value.available !== false && title !== value.slug,
  };
}

export function parseFavoriteList(value: unknown): WorkoutFavorite[] | undefined {
  if (!Array.isArray(value)) return;
  const favorites: WorkoutFavorite[] = [];
  for (const item of value) {
    const favorite = parseFavorite(item);
    if (favorite) favorites.push(favorite);
  }
  return favorites;
}

export function premadeDetail(workout: { minutes: number; format: string; timer: { mode: string } }) {
  const minutes = workout.timer.mode === "emom" ? `${workout.minutes} min` : `About ${workout.minutes} min`;
  return `${minutes} · ${workout.format}`;
}
