import { createClient } from "@supabase/supabase-js";
import { readAccountConfig } from "./config";
import { readPremadeFavoriteCounts } from "../workout/favorite-counts";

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

export async function loadPremadeFavoriteCounts() {
  try {
    const supabase = client();
    if (!supabase) return new Map<string, number>();
    const { data, error } = await supabase.rpc("premade_favorite_counts");
    if (error) return new Map<string, number>();
    return readPremadeFavoriteCounts(data);
  } catch {
    return new Map<string, number>();
  }
}
