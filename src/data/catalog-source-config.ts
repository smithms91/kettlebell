export class CatalogUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CatalogUnavailableError";
  }
}

export type CatalogConfig = { mode: "fixtures" } | { mode: "supabase"; url: URL; publishableKey: string };

function trimEnv(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function isCatalogUnavailable(error: unknown): error is CatalogUnavailableError {
  return error instanceof CatalogUnavailableError
    || (error instanceof Error && error.name === "CatalogUnavailableError");
}

export function readCatalogConfig(env: Record<string, string | undefined>): CatalogConfig {
  const mode = trimEnv(env.CATALOG_SOURCE);
  // Prefer SUPABASE_*; fall back to the same project credentials used for My Workouts.
  const rawUrl = trimEnv(env.SUPABASE_URL) ?? trimEnv(env.WORKOUT_AUTH_URL);
  const publishableKey = trimEnv(env.SUPABASE_PUBLISHABLE_KEY) ?? trimEnv(env.WORKOUT_AUTH_PUBLISHABLE_KEY);
  const hasSettings = rawUrl !== undefined || publishableKey !== undefined;
  // Unconfigured hosts (including Vercel production) use the local fixture catalog
  // until a project URL + publishable key are set for a published catalog.
  if (mode === "fixtures" || (mode === undefined && !hasSettings)) {
    if (hasSettings) throw new CatalogUnavailableError("Fixture mode cannot be combined with Supabase settings.");
    return { mode: "fixtures" };
  }
  if (mode !== undefined && mode !== "supabase") throw new CatalogUnavailableError("Unknown catalog source mode.");
  if (!rawUrl || !publishableKey || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey)) {
    throw new CatalogUnavailableError("The Supabase catalog requires a project URL and publishable key.");
  }

  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new CatalogUnavailableError("Invalid Supabase project URL.");
  }
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if ((url.protocol !== "https:" && !(loopback && url.protocol === "http:")) || url.username || url.password
    || url.search || url.hash || url.pathname !== "/") {
    throw new CatalogUnavailableError("Use an HTTPS Supabase project origin, or an HTTP loopback origin for local testing.");
  }
  return { mode: "supabase", url, publishableKey };
}
