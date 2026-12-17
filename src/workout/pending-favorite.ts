import { isPremadeSlug } from "./favorites.ts";
import { isWorkoutId } from "./saved-workout.ts";

export const pendingFavoriteKey = "kettlebell.pending-favorite";

export type PendingFavorite =
  | { kind: "saved"; workoutId: string }
  | { kind: "premade"; slug: string };

type FavoriteStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parsePendingFavorite(value: unknown): PendingFavorite | undefined {
  if (typeof value === "string") {
    try {
      return parsePendingFavorite(JSON.parse(value));
    } catch {
      return;
    }
  }
  if (!record(value)) return;
  if (value.kind === "saved" && isWorkoutId(value.workoutId)) {
    return { kind: "saved", workoutId: value.workoutId.toLowerCase() };
  }
  if (value.kind === "premade" && isPremadeSlug(value.slug)) {
    return { kind: "premade", slug: value.slug };
  }
}

export function samePendingFavorite(left: PendingFavorite, right: PendingFavorite) {
  return left.kind === "saved" && right.kind === "saved"
    ? left.workoutId === right.workoutId
    : left.kind === "premade" && right.kind === "premade" && left.slug === right.slug;
}

export function rememberPendingFavorite(storage: FavoriteStore, favorite: PendingFavorite) {
  storage.setItem(pendingFavoriteKey, JSON.stringify(favorite));
}

export function takePendingFavorite(storage: FavoriteStore) {
  const pending = parsePendingFavorite(storage.getItem(pendingFavoriteKey));
  storage.removeItem(pendingFavoriteKey);
  return pending;
}

export function clearPendingFavorite(storage: FavoriteStore) {
  storage.removeItem(pendingFavoriteKey);
}

/** Favorite the workout remembered before sign-in, when it is this page's workout. */
export async function resumePendingFavorite(storage: FavoriteStore, target: PendingFavorite, signal?: AbortSignal) {
  const pending = takePendingFavorite(storage);
  if (!pending) return;
  if (!samePendingFavorite(pending, target)) {
    rememberPendingFavorite(storage, pending);
    return;
  }
  if (signal?.aborted) {
    rememberPendingFavorite(storage, pending);
    return;
  }
  try {
    const response = await fetch("/api/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: crypto.randomUUID(), ...target }),
      signal,
    });
    const body = await response.json().catch(() => undefined) as { favorite?: unknown; error?: string } | undefined;
    return { ok: response.ok, body };
  } catch {
    if (signal?.aborted) rememberPendingFavorite(storage, pending);
  }
}
