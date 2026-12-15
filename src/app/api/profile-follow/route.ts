import { isAuthSessionMissingError } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { isSameOrigin, readAccountConfig } from "@/auth/config";
import { isPublicId } from "@/auth/public-id";
import { accountClient, accountJson } from "@/auth/server";

const endedSessions = new Set(["session_not_found", "refresh_token_not_found", "refresh_token_already_used", "bad_jwt"]);

async function handle(request: NextRequest) {
  const config = readAccountConfig(process.env);
  if (!config) return accountJson({ error: "Following isn’t available right now." }, 503);
  if (!isSameOrigin(request.headers.get("origin"), config)) {
    return accountJson({ error: "Unexpected request origin." }, 403);
  }
  const { supabase, json } = accountClient(request, config);
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError && !isAuthSessionMissingError(authError) && authError.status !== 401 && authError.status !== 403
    && !endedSessions.has(authError.code ?? "")) {
    return json({ error: "Couldn’t check your sign-in. Please try again." }, 503);
  }
  if (!user || user.is_anonymous) return json({ error: "Sign in to follow." }, 401);

  const payload = await request.json().catch(() => undefined);
  const publicId = payload && typeof payload === "object" && "publicId" in payload ? payload.publicId : undefined;
  const follow = payload && typeof payload === "object" && "follow" in payload ? payload.follow : undefined;
  if (!isPublicId(publicId) || typeof follow !== "boolean") return json({ error: "Profile not found." }, 404);

  const { error } = await supabase.rpc("set_profile_follow", { p_public_id: publicId, p_follow: follow });
  if (error?.code === "42501") return json({ error: "You can’t follow this profile." }, 403);
  if (error?.code === "P0002") return json({ error: "Profile not found." }, 404);
  if (error) return json({ error: "Couldn’t update that follow. Please try again." }, 503);
  return json({ ok: true });
}

async function followRequest(request: NextRequest) {
  try {
    return await handle(request);
  } catch {
    return accountJson({ error: "Following isn’t available right now." }, 503);
  }
}

export const POST = followRequest;
