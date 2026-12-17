import type { NextRequest } from "next/server";
import { authReturnPath, browserOrigin, readAccountConfig, returnCookie, safeReturnPath } from "@/auth/config";
import { accountClient, accountJson } from "@/auth/server";

function returnLocation(remembered: string | undefined, failed: boolean) {
  const back = authReturnPath(remembered);
  if (!failed) return back;
  if (safeReturnPath(remembered)) {
    const login = new URL("/login", "http://local.invalid");
    login.searchParams.set("auth", "failed");
    login.searchParams.set("next", back);
    return `${login.pathname}${login.search}`;
  }
  const library = new URL(back, "http://local.invalid");
  library.searchParams.set("auth", "failed");
  return `${library.pathname}${library.search}`;
}

export async function GET(request: NextRequest) {
  try {
    const config = readAccountConfig(process.env);
    if (!config) return accountJson({ error: "Sign-in is not available in this preview." }, 503);
    const { searchParams } = request.nextUrl;
    const appOrigin = browserOrigin(request.nextUrl.origin, config);
    const remembered = request.cookies.get(returnCookie)?.value;
    const client = accountClient(request, config);
    const code = searchParams.get("code");
    let failed = true;
    if (code && !searchParams.has("error")) {
      const { error } = await client.supabase.auth.exchangeCodeForSession(code);
      failed = !!error;
    }

    const response = client.redirect(new URL(returnLocation(remembered, failed), appOrigin));
    response.cookies.set(returnCookie, "", {
      httpOnly: true, secure: appOrigin.startsWith("https:"), sameSite: "lax", path: "/auth/callback", maxAge: 0,
    });
    return response;
  } catch {
    return accountJson({ error: "Sign-in didn’t finish. Please return to My Workouts and try again." }, 503);
  }
}
