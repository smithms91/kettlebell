import type { SupabaseClient, User } from "@supabase/supabase-js";
import { toAccountProfile } from "./account.ts";
import { isPublicId, newPublicId } from "./public-id.ts";

export function accountAvatar(user: User) {
  const avatar = toAccountProfile(user)?.avatarUrl;
  return avatar && avatar.length <= 500 ? avatar : null;
}

/** Creates the public profile row when a signed-in account does not have one yet. */
export async function ensurePublicProfile(supabase: SupabaseClient, user: User) {
  const avatar = accountAvatar(user);
  const existing = await supabase.from("account_profiles").select("public_id").maybeSingle();
  const currentId = existing.data?.public_id;
  if (existing.error) return { error: existing.error };
  if (isPublicId(currentId)) {
    const updated = await supabase.from("account_profiles").update({ avatar_url: avatar }).eq("owner_id", user.id);
    return updated.error ? { error: updated.error } : { publicId: currentId };
  }

  let lastError: { code?: string; message?: string } | null = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const publicId = newPublicId();
    const inserted = await supabase.from("account_profiles").insert({
      display_name: null,
      public_id: publicId,
      avatar_url: avatar,
    });
    if (!inserted.error) return { publicId };
    lastError = inserted.error;
    if (inserted.error.code !== "23505") return { error: inserted.error };
  }

  const again = await supabase.from("account_profiles").select("public_id").maybeSingle();
  const foundId = again.data?.public_id;
  if (again.error || !isPublicId(foundId)) return { error: again.error ?? lastError ?? { message: "missing profile" } };
  const updated = await supabase.from("account_profiles").update({ avatar_url: avatar }).eq("owner_id", user.id);
  return updated.error ? { error: updated.error } : { publicId: foundId };
}
