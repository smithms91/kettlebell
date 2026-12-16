import { isPublicId } from "../auth/public-id.ts";

export type PublicWorkout = { name: string; elapsedSeconds: number; completedAt: string };

export type PublicProfile = {
  publicId: string;
  displayName: string | null;
  avatarUrl: string | null;
  followers: number;
  following: number;
  completed: number;
  totalReps: number;
  volumeLb: number | null;
  premium: boolean;
  isOwner: boolean;
  viewerFollows: boolean;
  recent: PublicWorkout[];
};

function whole(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 10_000_000;
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function httpsAvatar(value: unknown) {
  if (typeof value !== "string" || value.length > 500 || /\s/.test(value)) return null;
  const url = URL.parse(value);
  return url?.protocol === "https:" && !url.username && !url.password ? url.href : null;
}

export type PublicPerson = {
  publicId: string;
  displayName: string | null;
  avatarUrl: string | null;
};

/** People on a public followers or following list. Account ids and emails are not part of this payload. */
export function readProfilePeople(value: unknown): PublicPerson[] {
  if (!Array.isArray(value)) return [];
  const people: PublicPerson[] = [];
  for (const item of value) {
    if (!record(item) || !isPublicId(item.publicId)) continue;
    const rawName = typeof item.displayName === "string" ? item.displayName.trim() : "";
    if (rawName.length > 80 || /[\u0000-\u001f\u007f]/.test(rawName)) continue;
    people.push({
      publicId: item.publicId,
      displayName: rawName || null,
      avatarUrl: httpsAvatar(item.avatarUrl),
    });
    if (people.length === 200) break;
  }
  return people;
}

/** Keeps only the public profile fields. Saved workouts and drafts are not part of this payload. */
export function readPublicProfile(value: unknown): PublicProfile | undefined {
  if (!record(value)) return;
  const publicId = value.publicId;
  const followers = value.followers;
  const following = value.following;
  const completed = value.completed;
  const totalReps = value.totalReps;
  const volumeLb = value.volumeLb;
  if (!isPublicId(publicId)) return;
  if (!whole(followers) || !whole(following) || !whole(completed) || !whole(totalReps)) return;
  if (volumeLb !== null && !whole(volumeLb)) return;
  if (!Array.isArray(value.recent) || value.recent.length > 8) return;
  const displayName = typeof value.displayName === "string" && value.displayName.trim() ? value.displayName.trim() : null;
  const recent: PublicWorkout[] = [];
  for (const item of value.recent) {
    if (!record(item)) return;
    const name = item.name;
    const elapsedSeconds = item.elapsedSeconds;
    const completedAt = item.completedAt;
    if (typeof name !== "string" || !name.trim() || name.length > 80) return;
    if (!whole(elapsedSeconds) || elapsedSeconds > 86_400) return;
    if (typeof completedAt !== "string" || !Number.isFinite(Date.parse(completedAt))) return;
    recent.push({ name: name.trim(), elapsedSeconds, completedAt });
  }
  return {
    publicId,
    displayName,
    avatarUrl: httpsAvatar(value.avatarUrl),
    followers,
    following,
    completed,
    totalReps,
    volumeLb: volumeLb === null ? null : volumeLb,
    premium: value.premium === true,
    isOwner: value.isOwner === true,
    viewerFollows: value.viewerFollows === true,
    recent,
  };
}
