import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import Stripe from "stripe";
import { billingAdmin, saveBillingRecord } from "@/billing/admin";
import { readBillingConfig } from "@/billing/config";
import { recordFromSubscription, type StripeSubscriptionShape } from "@/billing/subscription";

export const runtime = "nodejs";

function stored(status: number) {
  return new NextResponse(null, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const config = readBillingConfig(process.env);
  if (!config) return stored(503);
  const signature = request.headers.get("stripe-signature");
  if (!signature) return stored(400);
  const stripe = new Stripe(config.stripeSecretKey);
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await request.text(), signature, config.webhookSecret);
  } catch {
    return stored(400);
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      const subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
      if (session.mode !== "subscription" || !subscriptionId) return stored(200);
      const subscription = await stripe.subscriptions.retrieve(subscriptionId);
      const record = recordFromSubscription(subscription, session.metadata?.user_id ?? session.client_reference_id);
      if (record) await saveBillingRecord(config, record, event.created);
    } else if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
      const subscription = event.data.object;
      let record = recordFromSubscription(subscription as StripeSubscriptionShape);
      if (!record) {
        const { data, error } = await billingAdmin(config).from("billing_subscriptions")
          .select("owner_id").eq("stripe_subscription_id", subscription.id).maybeSingle();
        if (error) throw error;
        if (data?.owner_id) record = recordFromSubscription(subscription as StripeSubscriptionShape, data.owner_id);
      }
      if (record) await saveBillingRecord(config, record, event.created);
    }
  } catch {
    return stored(500);
  }
  return stored(200);
}
