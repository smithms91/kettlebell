import { isAuthSessionMissingError } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { isSameOrigin, readAccountConfig } from "@/auth/config";
import { maxDisplayNameLength, missingAccountProfile, parseDisplayName } from "@/auth/display-name";
import { accountAvatar, ensurePublicProfile } from "@/auth/ensure-profile";
import { accountClient, accountJson } from "@/auth/server";

const endedSessions = new Set(["session_not_found", "refresh_token_not_found", "refresh_token_already_used", "bad_jwt"]);

async function handle(request: NextRequest) {
  const config = readAccountConfig(process.env);
  if (!config) return accountJson({ error: "Display names aren’t available right now." }, 503);
  if (!isSameOrigin(request.headers.get("origin"), config)) {
    return accountJson({ error: "Unexpected request origin." }, 403);
  }
  const { supabase, json } = accountClient(request, config);
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError && !isAuthSessionMissingError(authError) && authError.status !== 401 && authError.status !== 403
    && !endedSessions.has(authError.code ?? "")) {
    return json({ error: "Couldn’t check your sign-in. Please try again." }, 503);
  }
  if (!user || user.is_anonymous) return json({ error: "Sign in before saving a display name." }, 401);

  const payload = await request.json().catch(() => undefined);
  if (!payload || typeof payload !== "object" || !("displayName" in payload)) {
    return json({ error: `Enter a display name up to ${maxDisplayNameLength} characters.` }, 400);
  }
  const displayName = parseDisplayName(payload.displayName);
  if (displayName === undefined) return json({ error: `Enter a display name up to ${maxDisplayNameLength} characters.` }, 400);

  const ensured = await ensurePublicProfile(supabase, user);
  if ("error" in ensured) {
    return json({ error: missingAccountProfile(ensured.error ?? null) ? "Display names aren’t available right now." : "Couldn’t save that name. Please try again." }, 503);
  }
  const { error: writeError } = await supabase.from("account_profiles").update({
    display_name: displayName,
    avatar_url: accountAvatar(user),
  }).eq("owner_id", user.id);
  if (writeError) {
    const invalid = writeError.code === "23514";
    return json({ error: invalid ? `Enter a display name up to ${maxDisplayNameLength} characters.` : "Couldn’t save that name. Please try again." }, invalid ? 400 : 503);
  }
  return json({ displayName, publicId: ensured.publicId });
}

async function accountRequest(request: NextRequest) {
  try {
    return await handle(request);
  } catch {
    return accountJson({ error: "Display names aren’t available right now." }, 503);
  }
}

export const POST = accountRequest;
