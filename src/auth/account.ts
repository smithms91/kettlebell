import type { User } from "@supabase/supabase-js";

export type AccountProfile = {
  email: string;
  name?: string;
  displayName?: string;
  avatarUrl?: string;
  publicId?: string;
};

function text(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function httpsUrl(value: unknown) {
  const raw = text(value);
  if (!raw) return;
  const url = URL.parse(raw);
  return url?.protocol === "https:" && !url.username && !url.password ? url.href : undefined;
}

/** Public profile fields safe to show in My Workouts. */
export function toAccountProfile(user: User): AccountProfile | undefined {
  const email = text(user.email);
  if (!email) return;
  const meta = user.user_metadata ?? {};
  const name = text(meta.full_name) ?? text(meta.name);
  const avatarUrl = httpsUrl(meta.avatar_url) ?? httpsUrl(meta.picture);
  return { email, ...(name ? { name } : {}), ...(avatarUrl ? { avatarUrl } : {}) };
}
