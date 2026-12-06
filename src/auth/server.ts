import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import type { AccountConfig } from "./config";

// Account sessions are used only by route handlers (including refresh), so
// cookie writes always reach a real response. Public/guest pages never refresh
// or cache a user's authenticated data.
export function accountClient(request: NextRequest, config: AccountConfig) {
  const cookies = new Map<string, { name: string; value: string; options: CookieOptions }>();
  const supabase = createServerClient(config.url, config.key, {
    cookieOptions: { name: "iron-intent-account", httpOnly: true, secure: config.origin.startsWith("https:"), sameSite: "lax", path: "/" },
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
