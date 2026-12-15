import { createClient } from "@supabase/supabase-js";
import type { BillingConfig } from "./config";
import { planFromSubscription } from "./plan";
import type { BillingRecord } from "./subscription";

export function billingAdmin(config: BillingConfig) {
  return createClient(config.supabaseUrl, config.supabaseSecretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
}

export async function saveBillingRecord(config: BillingConfig, record: BillingRecord, eventCreated: number) {
  const { error } = await billingAdmin(config).rpc("save_billing_subscription", {
    p_owner_id: record.ownerId,
    p_customer_id: record.customerId,
    p_subscription_id: record.subscriptionId,
    p_status: record.status,
    p_price_id: record.priceId,
    p_period_end: record.currentPeriodEnd,
    p_cancel_at_period_end: record.cancelAtPeriodEnd,
    p_premium: planFromSubscription({ status: record.status, priceId: record.priceId }, config.priceId) === "premium",
    p_event_created: new Date(eventCreated * 1000).toISOString(),
  });
  if (error) throw error;
}
