import type { ContactConfig } from "./config.ts";
import { readContactConfig } from "./config.ts";
import type { ContactMessage } from "./fields.ts";
import { parseContactFields } from "./fields.ts";
import { allowContactAttempt } from "./rate-limit.ts";

export const contactSendError = "Couldn’t send that message. Please try again.";
export const contactWaitError = "Please wait a few minutes before sending another message.";

export type ContactMailer = (config: ContactConfig, message: ContactMessage) => Promise<void>;

export async function submitContact(
  input: { payload: unknown; ip: string; now?: number },
  env: Record<string, string | undefined>,
  send: ContactMailer,
): Promise<{ status: number; body: { ok: true } | { error: string } }> {
  if (!allowContactAttempt(input.ip, input.now)) {
    return { status: 429, body: { error: contactWaitError } };
  }
  const parsed = parseContactFields(input.payload);
  if (!parsed.ok) return { status: 400, body: { error: parsed.error } };
  if (parsed.honeypot) return { status: 200, body: { ok: true } };

  const config = readContactConfig(env);
  if (!config) return { status: 503, body: { error: contactSendError } };
  try {
    await send(config, parsed.message);
  } catch {
    return { status: 503, body: { error: contactSendError } };
  }
  return { status: 200, body: { ok: true } };
}
