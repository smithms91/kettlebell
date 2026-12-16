import { isAuthSessionMissingError } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { isSameOrigin, readAccountConfig } from "@/auth/config";
import { accountClient, accountJson } from "@/auth/server";
import { getWorkout } from "@/data/workouts";
import {
  maxFavorites, parseFavoriteRequest, parseFavoriteRow, premadeDetail, toWorkoutFavorite, type FavoriteRow,
  type WorkoutFavorite,
} from "@/workout/favorites";
import { isWorkoutId, toSavedWorkout, type SavedWorkout } from "@/workout/saved-workout";

const columns = "id,kind,saved_workout_id,premade_slug,created_at";
const workoutColumns = "id,name,exercise_ids,exercise_targets,timer_mode,duration_seconds,work_seconds,rest_seconds,rounds,emom_pace,created_at,is_public";
const endedSessions = new Set(["session_not_found", "refresh_token_not_found", "refresh_token_already_used", "bad_jwt"]);

type AccountClient = ReturnType<typeof accountClient>["supabase"];

function missingTable(error: { code?: string; message?: string } | null) {
  return error?.code === "42P01" || error?.code === "PGRST205"
    || (/workout_favorites/.test(error?.message ?? "") && /schema cache|does not exist/i.test(error?.message ?? ""));
}

async function savedWorkouts(supabase: AccountClient, ids: readonly string[]) {
  const found = new Map<string, SavedWorkout>();
  if (!ids.length) return found;
  const { data, error } = await supabase.from("saved_workouts").select(workoutColumns).in("id", [...ids]);
  if (error) return undefined;
  for (const row of data) {
    const workout = toSavedWorkout(row);
    if (workout) found.set(workout.id, workout);
  }
  return found;
}

async function present(supabase: AccountClient, row: FavoriteRow, workouts?: Map<string, SavedWorkout>) {
  if (row.kind === "saved" && row.savedWorkoutId) {
    const known = workouts ?? await savedWorkouts(supabase, [row.savedWorkoutId]);
    if (!known) return undefined;
    return toWorkoutFavorite(row, known.get(row.savedWorkoutId), undefined);
  }
  const premade = row.premadeSlug ? await lookupPremade(row.premadeSlug) : undefined;
  return toWorkoutFavorite(row, undefined, premade);
}

async function lookupPremade(slug: string) {
  const workout = await getWorkout(slug);
  return workout ? { title: workout.title, detail: premadeDetail(workout) } : undefined;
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
      : json({ error: "Please sign in again before changing your favorites." }, 401);
  }

  if (request.method === "GET") {
    const { data, error } = await supabase.from("workout_favorites").select(columns).eq("owner_id", user.id)
      .order("created_at", { ascending: false }).order("id").limit(maxFavorites);
    if (missingTable(error)) return json({ error: "Favorites aren’t available yet." }, 503);
    if (error) return json({ error: "Couldn’t load your favorites. Please try again." }, 503);
    const rows = data.flatMap((row) => {
      const parsed = parseFavoriteRow(row);
      return parsed ? [parsed] : [];
    });
    const workouts = await savedWorkouts(supabase, rows.flatMap((row) => row.savedWorkoutId ? [row.savedWorkoutId] : []));
    if (!workouts) return json({ error: "Couldn’t load your favorites. Please try again." }, 503);
    const favorites: WorkoutFavorite[] = [];
    for (const row of rows) {
      const favorite = await present(supabase, row, workouts);
      if (favorite) favorites.push(favorite);
    }
    return json({ enabled: true, signedIn: true, favorites });
  }

  if (request.method === "DELETE") {
    const id = request.nextUrl.searchParams.get("id");
    if (!isWorkoutId(id)) return json({ error: "Invalid favorite." }, 400);
    const { error } = await supabase.from("workout_favorites").delete().eq("owner_id", user.id).eq("id", id);
    if (missingTable(error)) return json({ error: "Favorites aren’t available yet." }, 503);
    return error ? json({ error: "Couldn’t update that favorite. Please try again." }, 503) : json({ ok: true });
  }

  const payload = parseFavoriteRequest(await request.json().catch(() => undefined));
  if (!payload) return json({ error: "Choose a saved workout or a pre-made workout." }, 400);
  if (payload.kind === "premade" && !await lookupPremade(payload.slug)) {
    return json({ error: "That workout isn’t in the library." }, 404);
  }

  const target = supabase.from("workout_favorites").select(columns).eq("owner_id", user.id);
  const { data: existing, error: lookupError } = payload.kind === "saved"
    ? await target.eq("saved_workout_id", payload.workoutId).maybeSingle()
    : await target.eq("premade_slug", payload.slug).maybeSingle();
  if (missingTable(lookupError)) return json({ error: "Favorites aren’t available yet." }, 503);
  if (lookupError) return json({ error: "Couldn’t update that favorite. Please try again." }, 503);
  const already = parseFavoriteRow(existing);
  if (already) {
    const favorite = await present(supabase, already);
    return favorite ? json({ favorite }) : json({ error: "Couldn’t update that favorite. Please try again." }, 503);
  }

  const { count, error: countError } = await supabase.from("workout_favorites").select("id", { count: "exact", head: true })
    .eq("owner_id", user.id);
  if (countError || count === null) return json({ error: "Couldn’t update that favorite. Please try again." }, 503);
  if (count >= maxFavorites) {
    return json({ error: `You can keep up to ${maxFavorites} favorites. Remove one to add another.` }, 403);
  }

  const { data, error } = await supabase.from("workout_favorites").insert({
    id: payload.id,
    kind: payload.kind,
    saved_workout_id: payload.kind === "saved" ? payload.workoutId : null,
    premade_slug: payload.kind === "premade" ? payload.slug : null,
  }).select(columns).single();
  if (error?.code === "23505") {
    const { data: row, error: retryError } = await supabase.from("workout_favorites").select(columns)
      .eq("owner_id", user.id).or(payload.kind === "saved"
        ? `id.eq.${payload.id},saved_workout_id.eq.${payload.workoutId}`
        : `id.eq.${payload.id},premade_slug.eq.${payload.slug}`)
      .limit(1)
      .maybeSingle();
    if (retryError) return json({ error: "Couldn’t confirm that favorite. Please retry." }, 503);
    const parsed = parseFavoriteRow(row);
    const same = parsed && (payload.kind === "saved"
      ? parsed.savedWorkoutId === payload.workoutId
      : parsed.premadeSlug === payload.slug);
    if (!parsed || !same) return json({ error: "That favorite could not be matched. Please try again." }, 409);
    const favorite = await present(supabase, parsed);
    return favorite ? json({ favorite }) : json({ error: "Couldn’t confirm that favorite. Please retry." }, 503);
  }
  if (error?.code === "23503") return json({ error: "Save that workout before favoriting it." }, 404);
  if (missingTable(error)) return json({ error: "Favorites aren’t available yet." }, 503);
  const parsed = parseFavoriteRow(data);
  const favorite = parsed ? await present(supabase, parsed) : undefined;
  return error || !favorite ? json({ error: "Couldn’t update that favorite. Please try again." }, 503)
    : json({ favorite }, 201);
}

async function accountRequest(request: NextRequest) {
  try {
    return await handle(request);
  } catch {
    return accountJson({ error: "Favorites are temporarily unavailable." }, 503);
  }
}

export const GET = accountRequest;
export const POST = accountRequest;
export const DELETE = accountRequest;
