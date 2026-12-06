export class CatalogUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CatalogUnavailableError";
  }
}

export type CatalogConfig = { mode: "fixtures" } | { mode: "supabase"; url: URL; publishableKey: string };

export function readCatalogConfig(env: Record<string, string | undefined>): CatalogConfig {
  const { CATALOG_SOURCE: mode, SUPABASE_URL: rawUrl, SUPABASE_PUBLISHABLE_KEY: publishableKey } = env;
  const hasSettings = rawUrl !== undefined || publishableKey !== undefined;
  if (mode === "fixtures" || (mode === undefined && !hasSettings && env.NODE_ENV !== "production")) {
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
