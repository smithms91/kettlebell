import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { toAccountProfile } from "@/auth/account";
import { browserOrigin, isSameOrigin, readAccountConfig } from "@/auth/config";
import { accountClient } from "@/auth/server";
import { readBillingConfig } from "@/billing/config";
import { resolveAccountPlan } from "@/billing/plan";
import { isPlanPreviewAdmin } from "@/billing/preview";

function back(request: NextRequest, reason: string) {
  const target = new URL("/premium", request.nextUrl.origin);
  target.searchParams.set("checkout", reason);
  return NextResponse.redirect(target, 303);
}

export async function POST(request: NextRequest) {
  const account = (() => {
    try {
      return readAccountConfig(process.env);
    } catch {
      return;
    }
  })();
  const billing = readBillingConfig(process.env);
  if (!account || !billing) return back(request, "unavailable");
  if (!isSameOrigin(request.headers.get("origin"), account)) {
    return NextResponse.json({ error: "Unexpected request origin." }, { status: 403 });
  }
  const client = accountClient(request, account);
  const { data: { user } } = await client.supabase.auth.getUser();
  if (!user || user.is_anonymous) return back(request, "sign-in");

  if (isPlanPreviewAdmin(user.id)) {
    const { data, error } = await client.supabase.from("billing_plan_overrides").select("premium").maybeSingle();
    if (!error && data?.premium === true) return back(request, "preview");
  } else {
    const plan = await resolveAccountPlan(user.id, async (userId) => {
      const { data, error } = await client.supabase.from("billing_subscriptions")
        .select("status,price_id").eq("owner_id", userId).maybeSingle();
      if (error) throw error;
      return data ? { status: data.status, priceId: data.price_id } : null;
    }, billing.priceId);
    if (plan === "premium") return back(request, "already");
  }

  const { data: existing } = await client.supabase.from("billing_subscriptions")
    .select("stripe_customer_id").eq("owner_id", user.id).maybeSingle();
  const profile = toAccountProfile(user);
  const origin = browserOrigin(request.headers.get("origin"), account);
  try {
    const stripe = new Stripe(billing.stripeSecretKey);
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      client_reference_id: user.id,
      metadata: { user_id: user.id },
      subscription_data: { metadata: { user_id: user.id } },
      line_items: [{ price: billing.priceId, quantity: 1 }],
      success_url: `${origin}/premium?checkout=success`,
      cancel_url: `${origin}/premium?checkout=cancel`,
      ...(existing?.stripe_customer_id
        ? { customer: existing.stripe_customer_id }
        : profile?.email ? { customer_email: profile.email } : {}),
    });
    const destination = session.url ? URL.parse(session.url) : null;
    if (!destination || destination.origin !== "https://checkout.stripe.com") return back(request, "unavailable");
    return client.redirect(destination);
  } catch {
    return back(request, "unavailable");
  }
}
