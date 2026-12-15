import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { readBillingConfig } from "../src/billing/config.ts";
import { membershipDetail } from "../src/billing/membership.ts";
import { planFromSubscription } from "../src/billing/plan.ts";
import { planPreviewOwnerId, planWithPreview, resolveAccountPlanWithPreview } from "../src/billing/preview.ts";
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

test("the admin preview wins over Stripe and leaves every other account alone", async () => {
  const price = "price_abc123XYZ";
  const active = async () => ({ status: "active", priceId: price });
  const other = "83fae452-cc92-467c-8a56-20481a113c3a";
  assert.equal(planWithPreview(other, "premium", true), "premium");
  assert.equal(planWithPreview(other, "free", true), "free");
  assert.equal(planWithPreview(planPreviewOwnerId, "free", true), "premium");
  assert.equal(planWithPreview(planPreviewOwnerId, "premium", false), "free");
  assert.equal(planWithPreview(planPreviewOwnerId, "premium", null), "free");
  assert.equal(await resolveAccountPlanWithPreview(planPreviewOwnerId, active, price, async () => true), "premium");
  assert.equal(await resolveAccountPlanWithPreview(planPreviewOwnerId, async () => null, price, async () => true), "premium");
  assert.equal(await resolveAccountPlanWithPreview(planPreviewOwnerId, active, price, async () => false), "free");
  assert.equal(await resolveAccountPlanWithPreview(planPreviewOwnerId, active, price, async () => { throw new Error("down"); }), "free");
  let previewReads = 0;
  assert.equal(await resolveAccountPlanWithPreview(other, active, price, async () => {
    previewReads += 1;
    return true;
  }), "premium");
  assert.equal(previewReads, 0);
});

test("a subscription says when it renews or cancels", () => {
  const now = Date.parse("2026-12-15T00:00:00Z");
  const end = new Date(now + 30 * 86_400_000).toISOString();
  assert.equal(membershipDetail({ source: "stripe", cancelAtPeriodEnd: false, periodEnd: end, now }), "Your subscription renews in 30 days.");
  assert.equal(membershipDetail({ source: "stripe", cancelAtPeriodEnd: true, periodEnd: end, now }), "Your subscription will cancel in 30 days.");
  assert.equal(membershipDetail({
    source: "stripe",
    cancelAtPeriodEnd: true,
    periodEnd: new Date(now + 3 * 3_600_000).toISOString(),
    now,
  }), "Your subscription will cancel in 1 day.");
  assert.equal(membershipDetail({ source: "stripe", cancelAtPeriodEnd: false, periodEnd: new Date(now - 1000).toISOString(), now }), "Your subscription renews today.");
  assert.equal(membershipDetail({ source: "stripe", cancelAtPeriodEnd: false, periodEnd: null, now }), "Your subscription is active.");
  assert.equal(membershipDetail({ source: "preview", cancelAtPeriodEnd: false, periodEnd: end, now }).includes("preview switch"), true);
});

test("public profiles learn Premium only as a boolean", () => {
  const sql = readFileSync(new URL("../supabase/migrations/20261215120000_membership_status.sql", import.meta.url), "utf8");
  assert.equal(sql.includes("'premium', premium"), true);
  assert.equal(sql.includes("'currentPeriodEnd'"), false);
  assert.equal(sql.includes("'cancelAtPeriodEnd'"), false);
  assert.equal(sql.includes("revoke all on function public.save_billing_subscription(uuid, text, text, text, text, timestamptz, boolean, boolean, timestamptz) from public, anon, authenticated"), true);
});

test("a Stripe subscription save does not write the admin preview", () => {
  const files = [
    new URL("../src/billing/admin.ts", import.meta.url),
    new URL("../src/app/api/stripe/webhook/route.ts", import.meta.url),
    new URL("../supabase/migrations/20261215031000_save_billing_subscription.sql", import.meta.url),
  ];
  for (const file of files) assert.equal(readFileSync(file, "utf8").includes("billing_plan_overrides"), false);
  const preview = readFileSync(new URL("../supabase/migrations/20261215050000_billing_plan_overrides.sql", import.meta.url), "utf8");
  assert.equal(preview.includes(planPreviewOwnerId), true);
  assert.equal(preview.includes("revoke all on public.billing_plan_overrides from public, anon, authenticated, service_role"), true);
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
  assert.equal(record.cancelAtPeriodEnd, false);
  assert.equal(recordFromSubscription({
    id: "sub_123",
    customer: "cus_123",
    status: "active",
    cancel_at_period_end: true,
    metadata: { user_id: record.ownerId },
    items: { data: [{ price: "price_abc123XYZ", current_period_end: 1_800_000_000 }] },
  }).cancelAtPeriodEnd, true);
  assert.equal(recordFromSubscription({
    id: "sub_123", customer: "cus_123", status: "active", metadata: {},
  }, "not-a-user"), undefined);
  assert.equal(recordFromSubscription({
    id: "sub_123", customer: "cus_123", status: "weird", metadata: { user_id: record.ownerId },
  }), undefined);
});
