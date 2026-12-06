import type { NextRequest } from "next/server";
import { browserOrigin, libraryPath, readAccountConfig, returnCookie } from "@/auth/config";
import { accountClient, accountJson } from "@/auth/server";

export async function GET(request: NextRequest) {
  try {
    const config = readAccountConfig(process.env);
    if (!config) return accountJson({ error: "Sign-in is not available in this preview." }, 503);
    const { searchParams } = request.nextUrl;
    const appOrigin = browserOrigin(request.nextUrl.origin, config);
    const target = new URL(libraryPath(request.cookies.get(returnCookie)?.value), appOrigin);
    const client = accountClient(request, config);
    const code = searchParams.get("code");
    let failed = true;
    if (code && !searchParams.has("error")) {
      const { error } = await client.supabase.auth.exchangeCodeForSession(code);
      failed = !!error;
    }

    if (failed) target.searchParams.set("auth", "failed");
    const response = client.redirect(target);
    response.cookies.set(returnCookie, "", {
      httpOnly: true, secure: appOrigin.startsWith("https:"), sameSite: "lax", path: "/auth/callback", maxAge: 0,
    });
    return response;
  } catch {
    return accountJson({ error: "Sign-in didn’t finish. Please return to My Workouts and try again." }, 503);
  }
}
