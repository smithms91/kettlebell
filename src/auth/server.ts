import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { accountCookieName } from "./account-cookie";
import type { AccountConfig } from "./config";

// Session refresh stays in route handlers so a new cookie is written on the
// response. The root layout only reads this cookie for the header photo.
export function accountClient(request: NextRequest, config: AccountConfig) {
  const cookies = new Map<string, { name: string; value: string; options: CookieOptions }>();
  const supabase = createServerClient(config.url, config.key, {
    cookieOptions: { name: accountCookieName, httpOnly: true, secure: config.origin.startsWith("https:"), sameSite: "lax", path: "/" },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (updates) => {
        for (const cookie of updates) {
          cookies.set(cookie.name, cookie);
          request.cookies.set(cookie.name, cookie.value);
        }
      },
    },
    global: {
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    },
  });
  return {
    supabase,
    json: (body: unknown, status = 200) => send(NextResponse.json(body, { status })),
    redirect: (url: string | URL) => send(NextResponse.redirect(url, 303)),
  };

  function send(response: NextResponse) {
    for (const { name, value, options } of cookies.values()) response.cookies.set(name, value, options);
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  }
}

export function accountJson(body: unknown, status: number) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}
