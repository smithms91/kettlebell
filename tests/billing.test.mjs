import assert from "node:assert/strict";
import test from "node:test";
import { readBillingConfig } from "../src/billing/config.ts";
import { planFromSubscription } from "../src/billing/plan.ts";
import { recordFromSubscription } from "../src/billing/subscription.ts";

const account = {
  WORKOUT_AUTH_URL: "https://supabase.example",
  WORKOUT_AUTH_ORIGIN: "https://app.example",
  WORKOUT_AUTH_PUBLISHABLE_KEY: "sb_publishable_fake",
};
const billing = {
  ...account,
  STRIPE_SECRET_KEY: "sk_test_abc123XYZ",
  STRIPE_WEBHOOK_SECRET: "whsec_abc123XYZ",
  STRIPE_PRICE_ID: "price_abc123XYZ",
  WORKOUT_AUTH_SECRET_KEY: "sb_secret_fake_key",
};

test("billing stays closed until every server secret is present", () => {
  assert.equal(readBillingConfig(account), undefined);
  assert.equal(readBillingConfig({ ...billing, STRIPE_SECRET_KEY: "pk_test_abc123XYZ" }), undefined);
  assert.equal(readBillingConfig({ ...billing, WORKOUT_AUTH_SECRET_KEY: "sb_publishable_fake" }), undefined);
  const config = readBillingConfig(billing);
  assert.equal(config.priceId, "price_abc123XYZ");
  assert.equal(config.supabaseUrl, "https://supabase.example");
  assert.equal(config.stripeSecretKey.startsWith("sk_test_"), true);
});

test("only an active or trialing subscription for the configured price is premium", () => {
  const price = "price_abc123XYZ";
  assert.equal(planFromSubscription({ status: "active", priceId: price }, price), "premium");
  assert.equal(planFromSubscription({ status: "trialing", priceId: price }, price), "premium");
  assert.equal(planFromSubscription({ status: "past_due", priceId: price }, price), "free");
  assert.equal(planFromSubscription({ status: "active", priceId: price }, undefined), "free");
  assert.equal(planFromSubscription(null, price), "free");
});

test("a subscription event keeps the signed-in user and ignores unknown status", () => {
  const record = recordFromSubscription({
    id: "sub_123",
    customer: "cus_123",
    status: "active",
    metadata: { user_id: "83FAE452-CC92-467C-8A56-20481A113C3A" },
    items: { data: [{ price: { id: "price_abc123XYZ" }, current_period_end: 1_800_000_000 }] },
  });
  assert.equal(record.ownerId, "83fae452-cc92-467c-8a56-20481a113c3a");
  assert.equal(record.priceId, "price_abc123XYZ");
  assert.equal(record.currentPeriodEnd, new Date(1_800_000_000 * 1000).toISOString());
  assert.equal(recordFromSubscription({
    id: "sub_123", customer: "cus_123", status: "active", metadata: {},
  }, "not-a-user"), undefined);
  assert.equal(recordFromSubscription({
    id: "sub_123", customer: "cus_123", status: "weird", metadata: { user_id: record.ownerId },
  }), undefined);
});
