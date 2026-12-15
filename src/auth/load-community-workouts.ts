import { createClient } from "@supabase/supabase-js";
import { readCommunityWorkout, readCommunityWorkouts, type CommunityWorkout } from "../workout/community-workouts";
import { readAccountConfig } from "./config";

function client() {
  let config;
  try {
    config = readAccountConfig(process.env);
  } catch {
    return;
  }
  if (!config) return;
  return createClient(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
}

export async function loadCommunityWorkouts(): Promise<CommunityWorkout[]> {
  const supabase = client();
  if (!supabase) return [];
  const { data, error } = await supabase.rpc("list_community_workouts");
  if (error) return [];
  return readCommunityWorkouts(data);
}

export async function loadCommunityWorkout(publicId: string, workoutId: string): Promise<CommunityWorkout | undefined> {
  const supabase = client();
  if (!supabase) return;
  const { data, error } = await supabase.rpc("read_community_workout", {
    p_public_id: publicId,
    p_workout_id: workoutId,
  });
  if (error || data == null) return;
  return readCommunityWorkout(data);
}
