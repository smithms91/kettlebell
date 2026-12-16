import { isAuthSessionMissingError } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { toAccountProfile, type AccountProfile } from "@/auth/account";
import { ensurePublicProfile } from "@/auth/ensure-profile";
import { missingAccountProfile, parseDisplayName } from "@/auth/display-name";
import { isPublicId } from "@/auth/public-id";
import { isSameOrigin, readAccountConfig } from "@/auth/config";
import { accountClient, accountJson } from "@/auth/server";
import { readBillingConfig } from "@/billing/config";
import { canSaveAnotherWorkout, freeSavedWorkoutLimit, savedWorkoutLimit, type AccountPlan } from "@/billing/plan";
import { isPlanPreviewAdmin, resolveAccountPlanWithPreview } from "@/billing/preview";
import { isWorkoutId, parseSavedDescription, parseWorkoutRequest, savedWorkoutColumns, toSavedWorkout, type SavedWorkout } from "@/workout/saved-workout";

const columns = savedWorkoutColumns;

const endedSessions = new Set(["session_not_found", "refresh_token_not_found", "refresh_token_already_used", "bad_jwt"]);

function planPayload(plan: AccountPlan, savedCount: number) {
  const limit = savedWorkoutLimit(plan);
  return {
    plan,
    savedLimit: Number.isFinite(limit) ? limit : null,
    savedCount,
    canSave: canSaveAnotherWorkout(plan, savedCount),
    freeSavedLimit: freeSavedWorkoutLimit,
  };
}

async function handle(request: NextRequest) {
  const config = readAccountConfig(process.env);
  if (!config) return accountJson({ enabled: false }, request.method === "GET" ? 200 : 503);
  if (request.method !== "GET" && !isSameOrigin(request.headers.get("origin"), config)) {
    return accountJson({ error: "Unexpected request origin." }, 403);
  }
  const client = accountClient(request, config);
  const { supabase, json } = client;
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError && !isAuthSessionMissingError(authError) && authError.status !== 401 && authError.status !== 403
    && !endedSessions.has(authError.code ?? "")) {
    return json({ error: "Couldn’t check your sign-in. Please try again." }, 503);
  }
  if (!user || user.is_anonymous) {
    return request.method === "GET" ? json({ enabled: true, providers: config.providers, signedIn: false })
      : json({ error: "Please sign in again before changing your workouts." }, 401);
  }

  const billing = readBillingConfig(process.env);
  const plan = await resolveAccountPlanWithPreview(user.id, billing ? async (userId) => {
    const { data, error } = await supabase.from("billing_subscriptions").select("status,price_id").eq("owner_id", userId).maybeSingle();
    if (error) throw error;
    return data ? { status: data.status, priceId: data.price_id } : null;
  } : undefined, billing?.priceId, isPlanPreviewAdmin(user.id) ? async () => {
    const { data, error } = await supabase.from("billing_plan_overrides").select("premium").maybeSingle();
    if (error) throw error;
    return typeof data?.premium === "boolean" ? data.premium : null;
  } : undefined);

  if (request.method === "GET") {
    const signedIn = toAccountProfile(user);
    if (!signedIn) return json({ error: "Couldn’t load your account. Please sign in again." }, 401);
    const account = await withDisplayName(supabase, signedIn);
    if (!account) return json({ error: "Couldn’t load your account. Please try again." }, 503);
    const workouts: SavedWorkout[] = [];
    for (let offset = 0;;) {
      const { data, error } = await supabase.from("saved_workouts").select(columns).eq("owner_id", user.id)
        .order("created_at", { ascending: false }).order("id").range(offset, offset + 99);
      if (error) return json({ error: "Couldn’t load your workouts. Please try again." }, 503);
      if (!data.length) {
        return json({ enabled: true, signedIn: true, account, workouts, ...planPayload(plan, workouts.length) });
      }
      for (const row of data) {
        const workout = toSavedWorkout(row);
        if (workout) workouts.push(workout);
      }
      offset += data.length;
    }
  }

  if (request.method === "DELETE") {
    const id = request.nextUrl.searchParams.get("id");
    if (!isWorkoutId(id)) return json({ error: "Invalid workout." }, 400);
    const { error } = await supabase.from("saved_workouts").delete().eq("owner_id", user.id).eq("id", id);
    return error ? json({ error: "Couldn’t delete that workout. Please try again." }, 503) : json({ ok: true });
  }

  if (request.method === "PATCH") {
    const payload = await request.json().catch(() => undefined);
    const id = payload && typeof payload === "object" ? (payload as { id?: unknown }).id : undefined;
    const visibility = payload && typeof payload === "object" ? (payload as { visibility?: unknown }).visibility : undefined;
    if (!isWorkoutId(id) || (visibility !== "public" && visibility !== "private")) {
      return json({ error: "Choose public or private." }, 400);
    }
    if (visibility === "public") {
      const profile = await ensurePublicProfile(supabase, user);
      if (!("publicId" in profile)) return json({ error: "Couldn’t publish this workout. Please try again." }, 503);
    }
    const { data, error } = await supabase.from("saved_workouts")
      .update({ is_public: visibility === "public" })
      .eq("owner_id", user.id)
      .eq("id", id)
      .select(columns)
      .maybeSingle();
    const saved = toSavedWorkout(data);
    if (error || !saved) return json({ error: "Couldn’t update that workout. Please try again." }, error ? 503 : 404);
    return json({ workout: saved });
  }

  const payload = await request.json().catch(() => undefined);
  const visibility = payload && typeof payload === "object" && (payload as { visibility?: unknown }).visibility === "public"
    ? "public"
    : "private";
  if (payload && typeof payload === "object" && parseSavedDescription((payload as { description?: unknown }).description) === undefined) {
    return json({ error: "Keep the description to one short sentence, or leave it blank." }, 400);
  }
  const workout = parseWorkoutRequest(payload);
  if (!workout) return json({ error: "Enter a workout name and make sure your timer and exercise order are valid." }, 400);
  const { id, name, description, draft } = workout;

  async function alignVisibility(saved: SavedWorkout) {
    const owner = user;
    if (!owner) return;
    if (saved.isPublic === (visibility === "public")) return saved;
    if (visibility === "public") {
      const profile = await ensurePublicProfile(supabase, owner);
      if (!("publicId" in profile)) return;
    }
    const { data, error } = await supabase.from("saved_workouts")
      .update({ is_public: visibility === "public" })
      .eq("owner_id", owner.id)
      .eq("id", saved.id)
      .select(columns)
      .maybeSingle();
    return error ? undefined : toSavedWorkout(data);
  }

  function sameWorkout(saved: SavedWorkout | undefined): saved is SavedWorkout {
    return !!saved && saved.name === name && saved.description === description && JSON.stringify(saved.draft) === JSON.stringify(draft);
  }

  const { count, error: countError } = await supabase.from("saved_workouts").select("id", { count: "exact", head: true })
    .eq("owner_id", user.id);
  if (countError || count === null) return json({ error: "Couldn’t check your saved workouts. Please try again." }, 503);

  if (!canSaveAnotherWorkout(plan, count)) {
    // Idempotent retries for an already-saved request ID should still succeed.
    const { data: row, error: lookupError } = await supabase.from("saved_workouts").select(columns)
      .eq("owner_id", user.id).eq("id", id).maybeSingle();
    if (lookupError) return json({ error: "Couldn’t confirm the save. Please retry." }, 503);
    const existing = toSavedWorkout(row);
    if (sameWorkout(existing)) {
      const saved = await alignVisibility(existing);
      return saved ? json({ workout: saved }) : json({ error: "Couldn’t update that workout. Please try again." }, 503);
    }
    return json({
      error: `Free accounts can save up to ${freeSavedWorkoutLimit} workouts. Delete one to save another, or upgrade to Premium.`,
      code: "saved_workout_limit",
      ...planPayload(plan, count),
    }, 403);
  }

  if (visibility === "public") {
    const profile = await ensurePublicProfile(supabase, user);
    if (!("publicId" in profile)) return json({ error: "Couldn’t publish this workout. Please try again." }, 503);
  }

  const { data, error } = await supabase.from("saved_workouts").insert({
    id,
    name,
    description,
    exercise_ids: draft.exerciseIds,
    exercise_targets: draft.targets,
    timer_mode: draft.mode,
    duration_seconds: draft.durationSeconds,
    work_seconds: draft.intervals.workSeconds,
    rest_seconds: draft.intervals.restSeconds,
    rounds: draft.intervals.rounds,
    emom_pace: draft.emomPace === "fullMinute" ? "full_minute" : "reps",
    is_public: visibility === "public",
  }).select(columns).single();
  if (error?.code === "23505") {
    // A client can retry the same save after a missing response, without creating
    // another row or overwriting the workout under that request ID.
    const { data: row, error: lookupError } = await supabase.from("saved_workouts").select(columns)
      .eq("owner_id", user.id).eq("id", id).maybeSingle();
    if (lookupError) return json({ error: "Couldn’t confirm the save. Please retry." }, 503);
    const existing = toSavedWorkout(row);
    if (sameWorkout(existing)) {
      const saved = await alignVisibility(existing);
      return saved ? json({ workout: saved }) : json({ error: "Couldn’t update that workout. Please try again." }, 503);
    }
    return json({ error: "That save could not be matched. Change the name or edit the workout and try again." }, 409);
  }
  const saved = toSavedWorkout(data);
  return error || !saved ? json({ error: "Couldn’t save your workout. Nothing was saved to your account." }, 503)
    : json({ workout: saved }, 201);
}

async function withDisplayName(supabase: { from: (table: "account_profiles") => { select: (columns: string) => { maybeSingle: () => PromiseLike<{ data: { display_name?: unknown; public_id?: unknown } | null; error: { code?: string; message?: string } | null }> } } }, account: AccountProfile) {
  const { data, error } = await supabase.from("account_profiles").select("display_name,public_id").maybeSingle();
  if (error) return missingAccountProfile(error) ? account : undefined;
  const displayName = parseDisplayName(typeof data?.display_name === "string" ? data.display_name : undefined);
  const publicId = isPublicId(data?.public_id) ? data.public_id : undefined;
  return { ...account, ...(displayName ? { displayName } : {}), ...(publicId ? { publicId } : {}) };
}

async function accountRequest(request: NextRequest) {
  try {
    return await handle(request);
  } catch {
    return accountJson({ error: "My Workouts is temporarily unavailable." }, 503);
  }
}

export const GET = accountRequest;
export const POST = accountRequest;
export const PATCH = accountRequest;
export const DELETE = accountRequest;
