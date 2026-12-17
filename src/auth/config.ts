export type WorkoutProvider = "google" | "github";
export type AccountConfig = { url: string; key: string; origin: string; providers: WorkoutProvider[] };
export const returnCookie = "iron-intent-auth-return";

const loopbackHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);

function originOf(raw: string | undefined) {
  if (!raw) return;
  const url = URL.parse(raw);
  if (!url || url.pathname !== "/" || url.search || url.hash || url.username || url.password) return;
  const loopback = loopbackHosts.has(url.hostname);
  return url.protocol === "https:" || (loopback && url.protocol === "http:") ? url.origin : undefined;
}

/** Treat localhost / 127.0.0.1 / ::1 on the same port as one local preview family. */
function loopbackKey(origin: string) {
  const url = URL.parse(origin);
  if (!url || url.protocol !== "http:" || !loopbackHosts.has(url.hostname)) return;
  return `http://loopback:${url.port || (url.protocol === "http:" ? "80" : "443")}`;
}

export function readAccountConfig(env: Record<string, string | undefined>): AccountConfig | undefined {
  const { WORKOUT_AUTH_URL, WORKOUT_AUTH_PUBLISHABLE_KEY: key, WORKOUT_AUTH_ORIGIN, WORKOUT_AUTH_PROVIDERS } = env;
  if ([WORKOUT_AUTH_URL, key, WORKOUT_AUTH_ORIGIN, WORKOUT_AUTH_PROVIDERS].every((value) => value === undefined)) return;
  const url = originOf(WORKOUT_AUTH_URL);
  const origin = originOf(WORKOUT_AUTH_ORIGIN);
  const providers = [...new Set((WORKOUT_AUTH_PROVIDERS ?? "google").split(",").map((provider) => provider.trim()))];
  if (!url || !origin || !key || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)
    || !providers.every((provider): provider is WorkoutProvider => provider === "google" || provider === "github")) {
    throw new Error("Invalid My Workouts configuration.");
  }
  return { url, key, origin, providers };
}

export function libraryPath(from: unknown) {
  if (from === "builder") return "/my-workouts?from=builder";
  if (from === "history") return "/history";
  if (from === "account") return "/account";
  return "/my-workouts";
}

/** Same-origin path to reopen after sign-in. Rejects off-site and login URLs. */
export function safeReturnPath(value: unknown) {
  if (typeof value !== "string" || value.length < 1 || value.length > 300) return;
  if (!value.startsWith("/") || value.startsWith("//") || /[\u0000-\u001f\u007f\\]/.test(value)) return;
  const url = URL.parse(value, "http://local.invalid");
  if (!url || url.origin !== "http://local.invalid" || url.username || url.password || url.hash) return;
  if (url.pathname === "/login" || url.pathname.startsWith("/login/") || url.pathname === "/auth" || url.pathname.startsWith("/auth/")) return;
  return `${url.pathname}${url.search}`;
}

export function authReturnPath(value: unknown) {
  return safeReturnPath(value) ?? libraryPath(value);
}

/** Stay on the current page after sign-out. My Workouts has no guest library, so leave it for the workouts list. */
export function pageAfterSignOut(value: unknown) {
  const path = safeReturnPath(value);
  if (!path) return "/workouts";
  const url = new URL(path, "http://local.invalid");
  if (url.pathname === "/my-workouts" || url.pathname.startsWith("/my-workouts/")) return "/workouts";
  return path;
}

export function isSameOrigin(origin: string | null, config: AccountConfig) {
  if (!origin) return false;
  if (origin === config.origin) return true;
  const requestKey = loopbackKey(origin);
  const configuredKey = loopbackKey(config.origin);
  return !!requestKey && requestKey === configuredKey;
}

/** Prefer the browser's loopback host so OAuth callbacks land on the same origin as the tab. */
export function browserOrigin(origin: string | null | undefined, config: AccountConfig) {
  return origin && isSameOrigin(origin, config) ? origin : config.origin;
}
