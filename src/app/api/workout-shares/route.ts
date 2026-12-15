import { isAuthSessionMissingError } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { isSameOrigin, readAccountConfig } from "@/auth/config";
import { accountClient, accountJson } from "@/auth/server";
import { isShareToken, parseShareRequest, sharePath } from "@/workout/share";

const endedSessions = new Set(["session_not_found", "refresh_token_not_found", "refresh_token_already_used", "bad_jwt"]);

function missingShare(error: { code?: string; message?: string } | null) {
  return error?.code === "PGRST202" || error?.code === "42883"
    || /create_workout_share|workout_share_links/.test(error?.message ?? "") && /schema cache|does not exist|Could not find/i.test(error?.message ?? "");
}

export async function POST(request: NextRequest) {
  let config;
  try {
    config = readAccountConfig(process.env);
  } catch {
    return accountJson({ error: "Sharing isn’t available right now." }, 503);
  }
  if (!config) return accountJson({ error: "Sharing isn’t available right now." }, 503);
  if (!isSameOrigin(request.headers.get("origin"), config)) {
    return accountJson({ error: "Unexpected request origin." }, 403);
  }
  const { supabase, json } = accountClient(request, config);
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError && !isAuthSessionMissingError(authError) && authError.status !== 401 && authError.status !== 403
    && !endedSessions.has(authError.code ?? "")) {
    return json({ error: "Couldn’t check your sign-in. Please try again." }, 503);
  }
  if (!user || user.is_anonymous) return json({ error: "Sign in before creating a share link." }, 401);

  const share = parseShareRequest(await request.json().catch(() => undefined));
  if (!share) return json({ error: "Choose a saved workout or a history session to share." }, 400);
  const { data, error } = await supabase.rpc("create_workout_share", {
    p_kind: share.kind,
    p_saved_workout_id: share.kind === "saved_workout" ? share.id : null,
    p_session_id: share.kind === "history_session" ? share.id : null,
  });
  if (missingShare(error)) return json({ error: "Sharing isn’t available right now." }, 503);
  if (error?.code === "42501") return json({ error: "Sign in before creating a share link." }, 401);
  if (error) return json({ error: "Couldn’t create a share link. Please try again." }, 503);
  const path = typeof data === "string" ? sharePath(data) : undefined;
  return path ? json({ path }) : json({ error: "That item isn’t available to share." }, 404);
}
