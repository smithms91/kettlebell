import { isAuthSessionMissingError } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { isSameOrigin, readAccountConfig } from "@/auth/config";
import { ensurePublicProfile } from "@/auth/ensure-profile";
import { missingAccountProfile } from "@/auth/display-name";
import { isPublicId } from "@/auth/public-id";
import { accountClient, accountJson } from "@/auth/server";
import { readPublicProfile } from "@/workout/public-profile";

const endedSessions = new Set(["session_not_found", "refresh_token_not_found", "refresh_token_already_used", "bad_jwt"]);

async function signedIn(request: NextRequest) {
  const config = readAccountConfig(process.env);
  if (!config) return { config: undefined, response: accountJson({ error: "Profiles aren’t available right now." }, 503) };
  if (request.method !== "GET" && !isSameOrigin(request.headers.get("origin"), config)) {
    return { config, response: accountJson({ error: "Unexpected request origin." }, 403) };
  }
  const client = accountClient(request, config);
  const { data: { user }, error } = await client.supabase.auth.getUser();
  if (error && !isAuthSessionMissingError(error) && error.status !== 401 && error.status !== 403
    && !endedSessions.has(error.code ?? "")) {
    return { config, response: client.json({ error: "Couldn’t check your sign-in. Please try again." }, 503) };
  }
  if (!user || user.is_anonymous) return { config, client, user: undefined };
  return { config, client, user };
}

async function handle(request: NextRequest) {
  const session = await signedIn(request);
  if ("response" in session && session.response) return session.response;
  if (!session.client) return accountJson({ signedIn: false }, 200);

  if (request.method === "GET") {
    const publicId = request.nextUrl.searchParams.get("publicId");
    if (!isPublicId(publicId)) return session.client.json({ error: "Profile not found." }, 404);
    if (!session.user) return session.client.json({ signedIn: false });
    const { data, error } = await session.client.supabase.rpc("profile_page", { p_public_id: publicId });
    if (error) return session.client.json({ error: "Couldn’t open that profile. Please try again." }, 503);
    const profile = readPublicProfile(data);
    if (!profile) return session.client.json({ error: "Profile not found." }, 404);
    return session.client.json({ signedIn: true, isOwner: profile.isOwner, viewerFollows: profile.viewerFollows });
  }

  if (!session.user) return session.client.json({ error: "Sign in to open your profile." }, 401);
  const ensured = await ensurePublicProfile(session.client.supabase, session.user);
  if ("error" in ensured) {
    const missing = missingAccountProfile(ensured.error ?? null);
    return session.client.json({ error: missing ? "Profiles aren’t available right now." : "Couldn’t open your profile. Please try again." }, 503);
  }
  return session.client.json({ publicId: ensured.publicId });
}

async function profileRequest(request: NextRequest) {
  try {
    return await handle(request);
  } catch {
    return accountJson({ error: "Profiles aren’t available right now." }, 503);
  }
}

export const GET = profileRequest;
export const POST = profileRequest;
