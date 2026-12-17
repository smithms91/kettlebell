import type { NextRequest } from "next/server";
import { browserOrigin, isSameOrigin, pageAfterSignOut, readAccountConfig, safeReturnPath } from "@/auth/config";
import { accountClient, accountJson } from "@/auth/server";

export async function POST(request: NextRequest) {
  try {
    const config = readAccountConfig(process.env);
    if (!config) return accountJson({ error: "Sign-in is not available in this preview." }, 503);
    const origin = request.headers.get("origin");
    if (!isSameOrigin(origin, config)) return accountJson({ error: "Unexpected request origin." }, 403);
    const appOrigin = browserOrigin(origin, config);
    const client = accountClient(request, config);
    const form = await request.formData();
    const referer = URL.parse(request.headers.get("referer") ?? "");
    const fromReferer = referer && isSameOrigin(referer.origin, config) ? `${referer.pathname}${referer.search}` : undefined;
    const posted = form.get("next");
    const { error } = await client.supabase.auth.signOut({ scope: "local" });
    const target = new URL(pageAfterSignOut(typeof posted === "string" && posted ? posted : fromReferer), appOrigin);
    if (error) target.searchParams.set("auth", "sign-out-failed");
    return client.redirect(target);
  } catch {
    return accountJson({ error: "Couldn’t sign out. Please try again." }, 503);
  }
}
