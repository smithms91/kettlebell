import type { NextRequest } from "next/server";
import { browserOrigin, isSameOrigin, libraryPath, readAccountConfig, returnCookie, safeReturnPath } from "@/auth/config";
import { accountClient, accountJson } from "@/auth/server";

export async function POST(request: NextRequest) {
  try {
    const config = readAccountConfig(process.env);
    if (!config) return accountJson({ error: "Sign-in is not available in this preview." }, 503);
    const origin = request.headers.get("origin");
    if (!isSameOrigin(origin, config)) return accountJson({ error: "Unexpected request origin." }, 403);
    const appOrigin = browserOrigin(origin, config);

    const form = await request.formData();
    const from = form.get("from");
    const next = safeReturnPath(form.get("next"));
    const provider = config.providers.find((value) => value === form.get("provider"));
    if (!provider) return accountJson({ error: "That sign-in option is not enabled." }, 400);

    const callback = new URL("/auth/callback", appOrigin);
    const client = accountClient(request, config);
    const { data, error } = await client.supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: callback.href,
        skipBrowserRedirect: true,
        // Always show the provider account chooser so a cached Google session
        // does not silently reuse the last signed-in email.
        queryParams: { prompt: "select_account" },
      },
    });

    const authorize = data.url && URL.parse(data.url);
    if (!error && authorize && authorize.origin === config.url && authorize.pathname === "/auth/v1/authorize") {
      const response = client.redirect(authorize);
      response.cookies.set(returnCookie, next ?? (from === "builder" ? "builder" : from === "history" ? "history" : from === "account" ? "account" : "library"), {
        httpOnly: true, secure: appOrigin.startsWith("https:"), sameSite: "lax", path: "/auth/callback", maxAge: 600,
      });
      return response;
    }

    const failure = new URL(next ? "/login" : libraryPath(from), appOrigin);
    if (next) failure.searchParams.set("next", next);
    failure.searchParams.set("auth", "failed");
    return client.redirect(failure);
  } catch {
    return accountJson({ error: "Couldn’t open sign-in. Please return to My Workouts and try again." }, 503);
  }
}
