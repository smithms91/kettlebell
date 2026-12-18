export type TurnstileCheck = {
  siteKey: string;
  secretKey: string;
};

function trim(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

/** Both keys are required. A missing widget stays closed. */
export function readTurnstileConfig(env: Record<string, string | undefined>): TurnstileCheck | undefined {
  const siteKey = trim(env.TURNSTILE_SITE_KEY);
  const secretKey = trim(env.TURNSTILE_SECRET_KEY);
  if (!siteKey || !secretKey) return;
  if (siteKey.length < 20 || siteKey.length > 200) return;
  if (secretKey.length < 20 || secretKey.length > 200) return;
  return { siteKey, secretKey };
}

export type TurnstileVerifier = (token: string, secret: string, ip: string) => Promise<boolean>;

/** Cloudflare Siteverify. Any failure, including a missing token, is a rejection. */
export async function verifyTurnstileToken(token: string, secret: string, ip: string) {
  if (!token || token.length > 2048 || !secret) return false;
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        secret,
        response: token,
        ...(ip && ip !== "unknown" ? { remoteip: ip } : {}),
      }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) return false;
    const body: unknown = await response.json();
    return !!body && typeof body === "object" && "success" in body && body.success === true;
  } catch {
    return false;
  }
}
