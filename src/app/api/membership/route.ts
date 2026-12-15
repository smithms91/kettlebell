import { isAuthSessionMissingError } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import Stripe from "stripe";
import { readAccountConfig } from "@/auth/config";
import { accountClient, accountJson } from "@/auth/server";
import { saveBillingRecord } from "@/billing/admin";
import { readBillingConfig } from "@/billing/config";
import { billingCharge, type BillingCharge } from "@/billing/charges";
import { membershipDetail } from "@/billing/membership";
import { planFromSubscription } from "@/billing/plan";
import { isPlanPreviewAdmin } from "@/billing/preview";
import { recordFromSubscription, type StripeSubscriptionShape } from "@/billing/subscription";

const endedSessions = new Set(["session_not_found", "refresh_token_not_found", "refresh_token_already_used", "bad_jwt"]);

type SubscriptionRow = {
  status: string | null;
  price_id: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean | null;
  stripe_subscription_id: string | null;
  stripe_customer_id: string | null;
};

export async function GET(request: NextRequest) {
  const config = readAccountConfig(process.env);
  if (!config) return accountJson({ error: "Membership isn’t available right now." }, 503);
  const client = accountClient(request, config);
  const { supabase, json } = client;
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError && !isAuthSessionMissingError(authError) && authError.status !== 401 && authError.status !== 403
    && !endedSessions.has(authError.code ?? "")) {
    return json({ error: "Couldn’t check your sign-in. Please try again." }, 503);
  }
  if (!user || user.is_anonymous) return json({ signedIn: false });

  const billing = readBillingConfig(process.env);
  const { data, error } = await supabase.from("billing_subscriptions")
    .select("status,price_id,current_period_end,cancel_at_period_end,stripe_subscription_id,stripe_customer_id")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (error) return json({ error: "Couldn’t load your membership. Please try again." }, 503);
  const row = await currentSubscription(billing, user.id, data);
  const charges = await loadCharges(billing, data?.stripe_customer_id ?? null);

  const stripePremium = planFromSubscription(
    row ? { status: row.status, priceId: row.price_id } : null,
    billing?.priceId,
  ) === "premium";
  if (stripePremium && row) {
    return json({
      signedIn: true,
      premium: true,
      message: membershipDetail({
        source: "stripe",
        cancelAtPeriodEnd: row.cancel_at_period_end === true,
        periodEnd: row.current_period_end,
        now: Date.now(),
      }),
      ...charges,
    });
  }

  if (isPlanPreviewAdmin(user.id)) {
    const { data: preview, error: previewError } = await supabase.from("billing_plan_overrides").select("premium").maybeSingle();
    if (previewError) return json({ error: "Couldn’t load your membership. Please try again." }, 503);
    if (preview?.premium === true) {
      return json({
        signedIn: true,
        premium: true,
        message: membershipDetail({ source: "preview", cancelAtPeriodEnd: false, periodEnd: null, now: Date.now() }),
        ...charges,
      });
    }
  }

  return json({ signedIn: true, premium: false, ...charges });
}

async function loadCharges(billing: ReturnType<typeof readBillingConfig>, customerId: string | null) {
  const empty = { invoices: [] as BillingCharge[] };
  if (!billing || !customerId || !/^cus_[A-Za-z0-9]+$/.test(customerId)) return empty;
  try {
    const stripe = new Stripe(billing.stripeSecretKey);
    const listed = await stripe.invoices.list({ customer: customerId, limit: 24 });
    return {
      invoices: listed.data.flatMap((invoice) => {
        const charge = billingCharge(invoice);
        return charge ? [charge] : [];
      }),
    };
  } catch {
    return { invoices: [] as BillingCharge[], invoicesUnavailable: true };
  }
}

async function currentSubscription(
  billing: ReturnType<typeof readBillingConfig>,
  userId: string,
  row: SubscriptionRow | null,
) {
  if (!billing || !row?.stripe_subscription_id) return row;
  try {
    const stripe = new Stripe(billing.stripeSecretKey);
    const subscription = await stripe.subscriptions.retrieve(row.stripe_subscription_id);
    const record = recordFromSubscription(subscription as StripeSubscriptionShape, userId);
    if (!record || record.ownerId !== userId) return row;
    await saveBillingRecord(billing, record, Math.floor(Date.now() / 1000));
    return {
      status: record.status,
      price_id: record.priceId,
      current_period_end: record.currentPeriodEnd,
      cancel_at_period_end: record.cancelAtPeriodEnd,
      stripe_subscription_id: record.subscriptionId,
    };
  } catch {
    return row;
  }
}
