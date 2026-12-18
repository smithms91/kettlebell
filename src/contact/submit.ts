import type { ContactConfig } from "./config.ts";
import { readContactConfig } from "./config.ts";
import type { ContactMessage } from "./fields.ts";
import { parseContactFields } from "./fields.ts";
import { contactPassAccepted } from "./pass.ts";
import { allowContactAttempt } from "./rate-limit.ts";
import { readTurnstileConfig, verifyTurnstileToken, type TurnstileVerifier } from "./turnstile.ts";

export const contactSendError = "Couldn’t send that message. Please try again.";
export const contactWaitError = "Please wait a few minutes before sending another message.";

export type ContactMailer = (config: ContactConfig, message: ContactMessage) => Promise<void>;

function payloadField(payload: unknown, key: string) {
  if (!payload || typeof payload !== "object" || !(key in payload)) return "";
  const value = (payload as Record<string, unknown>)[key];
  return typeof value === "string" ? value.trim() : "";
}

export async function submitContact(
  input: { payload: unknown; ip: string; now?: number },
  env: Record<string, string | undefined>,
  send: ContactMailer,
  verify: TurnstileVerifier = verifyTurnstileToken,
): Promise<{ status: number; body: { ok: true } | { error: string } }> {
  if (!allowContactAttempt(input.ip, input.now)) {
    return { status: 429, body: { error: contactWaitError } };
  }
  const parsed = parseContactFields(input.payload);
  if (!parsed.ok) return { status: 400, body: { error: parsed.error } };
  if (parsed.honeypot) return { status: 200, body: { ok: true } };

  const turnstile = readTurnstileConfig(env);
  const now = input.now ?? Date.now();
  const token = payloadField(input.payload, "turnstileToken");
  if (!turnstile || !contactPassAccepted(payloadField(input.payload, "opened"), turnstile?.secretKey ?? "", now)) {
    return { status: 503, body: { error: contactSendError } };
  }
  if (!token || token.length > 2048 || !await verify(token, turnstile.secretKey, input.ip)) {
    return { status: 503, body: { error: contactSendError } };
  }

  const config = readContactConfig(env);
  if (!config) return { status: 503, body: { error: contactSendError } };
  try {
    await send(config, parsed.message);
  } catch {
    return { status: 503, body: { error: contactSendError } };
  }
  return { status: 200, body: { ok: true } };
}
