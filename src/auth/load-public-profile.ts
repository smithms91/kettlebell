import { createClient } from "@supabase/supabase-js";
import { cache } from "react";
import { readPublicProfile, type PublicProfile } from "../workout/public-profile.ts";
import { readAccountConfig } from "./config.ts";
import { isPublicId } from "./public-id.ts";

export type LoadedProfile =
  | { status: "ok"; profile: PublicProfile }
  | { status: "missing" }
  | { status: "unavailable" };

export const loadPublicProfile = cache(async (publicId: string): Promise<LoadedProfile> => {
  if (!isPublicId(publicId)) return { status: "missing" };
  let config;
  try {
    config = readAccountConfig(process.env);
  } catch {
    return { status: "unavailable" };
  }
  if (!config) return { status: "unavailable" };
  const supabase = createClient(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
  const { data, error } = await supabase.rpc("profile_page", { p_public_id: publicId });
  if (error) return { status: "unavailable" };
  if (data == null) return { status: "missing" };
  const profile = readPublicProfile(data);
  return profile ? { status: "ok", profile } : { status: "unavailable" };
});
