import { createHmac, timingSafeEqual } from "node:crypto";

const minAgeMs = 3_000;
const maxAgeMs = 12 * 60 * 60 * 1000;

/** Signed moment the form was rendered. A submit sooner than a few seconds is rejected. */
export function issueContactPass(secret: string, now = Date.now()) {
  const payload = String(now);
  const mac = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${mac}`;
}

export function contactPassAccepted(token: unknown, secret: string, now = Date.now()) {
  if (!secret || typeof token !== "string") return false;
  const dot = token.indexOf(".");
  if (dot < 12) return false;
  const payload = token.slice(0, dot);
  const mac = token.slice(dot + 1);
  if (!/^\d{12,16}$/.test(payload) || mac.length < 20) return false;
  const expected = createHmac("sha256", secret).update(payload).digest("base64url");
  const left = Buffer.from(mac);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return false;
  const age = now - Number(payload);
  return age >= minAgeMs && age <= maxAgeMs;
}
