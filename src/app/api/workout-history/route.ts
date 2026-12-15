import { isAuthSessionMissingError } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { isSameOrigin, readAccountConfig } from "@/auth/config";
import { accountClient, accountJson } from "@/auth/server";
import { parseSessionLog, toHistorySession } from "@/workout/history";
import { tallySession } from "@/workout/profile-totals";

const columns = "id,name,source,exercise_names,timer_mode,outcome,elapsed_seconds,completed_at";
const endedSessions = new Set(["session_not_found", "refresh_token_not_found", "refresh_token_already_used", "bad_jwt"]);

function missingTable(error: { code?: string; message?: string } | null) {
  return error?.code === "42P01" || error?.code === "PGRST205" || /workout_sessions/.test(error?.message ?? "") && /schema cache|does not exist/i.test(error?.message ?? "");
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
      : json({ error: "Sign in to keep this session in your history." }, 401);
  }

  if (request.method === "GET") {
    const { data, error } = await supabase.from("workout_sessions").select(columns).eq("owner_id", user.id)
      .order("completed_at", { ascending: false }).order("id", { ascending: false }).limit(100);
    if (missingTable(error)) return json({ error: "Workout history isn’t available yet." }, 503);
    if (error) return json({ error: "Couldn’t load your history. Please try again." }, 503);
    const sessions = [];
    for (const row of data) {
      const session = toHistorySession(row);
      if (session) sessions.push(session);
    }
    return json({ enabled: true, signedIn: true, sessions });
  }

  if (request.method === "DELETE") {
    const id = Number(request.nextUrl.searchParams.get("id"));
    if (!Number.isSafeInteger(id) || id < 1) return json({ error: "Invalid session." }, 400);
    const { error } = await supabase.from("workout_sessions").delete().eq("owner_id", user.id).eq("id", id);
    if (missingTable(error)) return json({ error: "Workout history isn’t available yet." }, 503);
    return error ? json({ error: "Couldn’t delete that session. Please try again." }, 503) : json({ ok: true });
  }

  const log = parseSessionLog(await request.json().catch(() => undefined));
  if (!log) return json({ error: "That session couldn’t be saved to history." }, 400);
  const totals = tallySession(log);
  const { data, error } = await supabase.from("workout_sessions").insert({
    client_id: log.clientId,
    name: log.name,
    source: log.source,
    exercise_ids: log.exerciseIds,
    exercise_names: log.exerciseNames,
    timer_mode: log.mode,
    duration_seconds: log.durationSeconds,
    work_seconds: log.workSeconds,
    rest_seconds: log.restSeconds,
    rounds: log.rounds,
    emom_pace: log.emomPace,
    outcome: log.outcome,
    elapsed_seconds: log.elapsedSeconds,
    total_reps: totals.totalReps,
    volume_lb: totals.volumeLb,
  }).select(columns).single();
  if (error?.code === "23505") {
    const { data: row, error: lookupError } = await supabase.from("workout_sessions").select(columns)
      .eq("owner_id", user.id).eq("client_id", log.clientId).maybeSingle();
    if (lookupError) return json({ error: "Couldn’t confirm the history save. Please retry." }, 503);
    const session = toHistorySession(row);
    return session ? json({ session }) : json({ error: "Couldn’t confirm the history save. Please retry." }, 503);
  }
  if (missingTable(error)) return json({ error: "Workout history isn’t available yet." }, 503);
  const session = toHistorySession(data);
  return error || !session ? json({ error: "Couldn’t save this session to your history." }, 503) : json({ session }, 201);
}

async function historyRequest(request: NextRequest) {
  try {
    return await handle(request);
  } catch {
    return accountJson({ error: "Workout history is temporarily unavailable." }, 503);
  }
}

export const GET = historyRequest;
export const POST = historyRequest;
export const DELETE = historyRequest;
