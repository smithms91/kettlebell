import { combineChunks, stringFromBase64URL } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import { toAccountProfile } from "./account.ts";

/** Cookie name shared with the route-handler session. The layout only reads it. */
export const accountCookieName = "iron-intent-account";

const base64Prefix = "base64-";

type CookiePair = { name: string; value: string };

export type HeaderAccountHint = { label: string; avatarUrl?: string };

/**
 * Photo and name already stored in the session cookie. No Auth request and no refresh.
 * Returns nothing when the cookie is missing, partial, or not a signed-in user.
 */
export async function headerAccountFromCookies(cookies: readonly CookiePair[]): Promise<HeaderAccountHint | undefined> {
  const raw = await combineChunks(accountCookieName, (name) => cookies.find((cookie) => cookie.name === name)?.value ?? null);
  const user = raw ? userFromCookie(raw) : undefined;
  const profile = user ? toAccountProfile(user) : undefined;
  if (!profile) return;
  return { label: profile.name ?? profile.email, ...(profile.avatarUrl ? { avatarUrl: profile.avatarUrl } : {}) };
}

function userFromCookie(value: string): User | undefined {
  let json = value;
  if (value.startsWith(base64Prefix)) {
    try {
      json = stringFromBase64URL(value.slice(base64Prefix.length));
    } catch {
      return;
    }
  }
  try {
    const parsed = JSON.parse(json) as { user?: User };
    const user = parsed?.user;
    if (!user || typeof user !== "object" || user.is_anonymous) return;
    return user;
  } catch {
    return;
  }
}
