import { readAccountConfig } from "../auth/config.ts";

export type BillingConfig = {
  stripeSecretKey: string;
  webhookSecret: string;
  priceId: string;
  supabaseUrl: string;
  supabaseSecretKey: string;
};

function trim(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

/** Billing stays off until every server secret is present and shaped correctly. */
export function readBillingConfig(env: Record<string, string | undefined>): BillingConfig | undefined {
  let account;
  try {
    account = readAccountConfig(env);
  } catch {
    return;
  }
  if (!account) return;
  const stripeSecretKey = trim(env.STRIPE_SECRET_KEY);
  const webhookSecret = trim(env.STRIPE_WEBHOOK_SECRET);
  const priceId = trim(env.STRIPE_PRICE_ID);
  const supabaseSecretKey = trim(env.WORKOUT_AUTH_SECRET_KEY);
  if (!stripeSecretKey || !webhookSecret || !priceId || !supabaseSecretKey) return;
  if (!/^sk_(test|live)_[A-Za-z0-9]+$/.test(stripeSecretKey)) return;
  if (!/^whsec_[A-Za-z0-9+/=_-]+$/.test(webhookSecret)) return;
  if (!/^price_[A-Za-z0-9]+$/.test(priceId)) return;
  if (!/^sb_secret_[A-Za-z0-9_-]+$/.test(supabaseSecretKey)) return;
  return { stripeSecretKey, webhookSecret, priceId, supabaseUrl: account.url, supabaseSecretKey };
}
