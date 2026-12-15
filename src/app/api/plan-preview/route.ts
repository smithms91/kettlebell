import { isAuthSessionMissingError } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { isSameOrigin, readAccountConfig } from "@/auth/config";
import { accountClient, accountJson } from "@/auth/server";
import { isPlanPreviewAdmin, planPreviewOwnerId } from "@/billing/preview";

const endedSessions = new Set(["session_not_found", "refresh_token_not_found", "refresh_token_already_used", "bad_jwt"]);

function previewChoice(value: unknown) {
  return value === "on" ? true : value === "off" ? false : undefined;
}

async function handle(request: NextRequest) {
  const config = readAccountConfig(process.env);
  if (!config) return accountJson({ enabled: false, admin: false }, request.method === "GET" ? 200 : 503);
  if (request.method !== "GET" && !isSameOrigin(request.headers.get("origin"), config)) {
    return accountJson({ error: "Unexpected request origin." }, 403);
  }
  const { supabase, json } = accountClient(request, config);
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError && !isAuthSessionMissingError(authError) && authError.status !== 401 && authError.status !== 403
    && !endedSessions.has(authError.code ?? "")) {
    return json({ error: "Couldn’t check your sign-in. Please try again." }, 503);
  }
  if (!user || user.is_anonymous || !isPlanPreviewAdmin(user.id)) {
    return request.method === "GET" ? json({ enabled: true, admin: false })
      : json({ error: "Premium preview isn’t available for this account." }, 403);
  }

  if (request.method === "GET") {
    const { data, error } = await supabase.from("billing_plan_overrides").select("premium").maybeSingle();
    if (error) return json({ admin: true, error: "Premium preview isn’t available right now." }, 503);
    return json({ enabled: true, admin: true, premium: data?.premium === true });
  }

  const payload = await request.json().catch(() => undefined);
  const premium = previewChoice(payload && typeof payload === "object" ? payload.premium : undefined);
  if (premium === undefined) return json({ error: "Choose premium on or premium off." }, 400);

  const { data: existing, error: readError } = await supabase.from("billing_plan_overrides").select("premium").maybeSingle();
  if (readError) return json({ admin: true, error: "Couldn’t update the preview. Please try again." }, 503);
  const { error: writeError } = existing
    ? await supabase.from("billing_plan_overrides").update({ premium }).eq("owner_id", planPreviewOwnerId)
    : await supabase.from("billing_plan_overrides").insert({ premium });
  if (writeError?.code === "23505") {
    const { error: retryError } = await supabase.from("billing_plan_overrides").update({ premium }).eq("owner_id", planPreviewOwnerId);
    if (retryError) return json({ admin: true, error: "Couldn’t update the preview. Please try again." }, 503);
  } else if (writeError) {
    return json({ admin: true, error: "Couldn’t update the preview. Please try again." }, 503);
  }
  return json({ enabled: true, admin: true, premium });
}

async function accountRequest(request: NextRequest) {
  try {
    return await handle(request);
  } catch {
    return accountJson({ error: "Premium preview isn’t available right now." }, 503);
  }
}

export const GET = accountRequest;
export const POST = accountRequest;
