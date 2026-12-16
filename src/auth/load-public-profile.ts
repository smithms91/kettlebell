import { createClient } from "@supabase/supabase-js";
import { cache } from "react";
import { readProfilePeople, readPublicProfile, type PublicPerson, type PublicProfile } from "../workout/public-profile.ts";
import { readAccountConfig } from "./config.ts";
import { isPublicId } from "./public-id.ts";

export type LoadedProfile =
  | { status: "ok"; profile: PublicProfile }
  | { status: "missing" }
  | { status: "unavailable" };

function profileClient() {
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

export const loadPublicProfile = cache(async (publicId: string): Promise<LoadedProfile> => {
  if (!isPublicId(publicId)) return { status: "missing" };
  const supabase = profileClient();
  if (!supabase) return { status: "unavailable" };
  const { data, error } = await supabase.rpc("profile_page", { p_public_id: publicId });
  if (error) return { status: "unavailable" };
  if (data == null) return { status: "missing" };
  const profile = readPublicProfile(data);
  return profile ? { status: "ok", profile } : { status: "unavailable" };
});

export const loadProfilePeople = cache(async (
  publicId: string,
  relation: "followers" | "following",
): Promise<PublicPerson[] | undefined> => {
  if (!isPublicId(publicId)) return [];
  const supabase = profileClient();
  if (!supabase) return;
  const { data, error } = await supabase.rpc("list_profile_people", {
    p_public_id: publicId,
    p_relation: relation,
  });
  if (error) return;
  return readProfilePeople(data);
});
