import type { Metadata } from "next";
import { readBillingConfig } from "@/billing/config";
import { freeSavedWorkoutLimit } from "@/billing/plan";
import { PremiumPreviewSwitch } from "@/components/premium-preview-switch";

export const metadata: Metadata = {
  title: "Premium",
  description: `Premium removes the ${freeSavedWorkoutLimit}-workout save cap. The rest of Iron & Intent stays free. Upgrade uses Stripe Checkout.`,
};

const checkoutNote = {
  success: "Stripe is confirming the subscription. The save cap lifts when it is active or trialing.",
  cancel: "Checkout was canceled. You were not charged.",
  unavailable: "Checkout isn’t available right now.",
  "sign-in": "Sign in before upgrading.",
  already: "This account already has an active Premium subscription.",
  preview: "Premium preview is on for this account, so checkout stays closed. Payment was not started.",
} as const;

export default async function PremiumPage({ searchParams }: { searchParams: Promise<{ checkout?: string }> }) {
  const { checkout } = await searchParams;
  const note = checkout && checkout in checkoutNote ? checkoutNote[checkout as keyof typeof checkoutNote] : undefined;
  const billingReady = readBillingConfig(process.env) !== undefined;
  return (
    <div className="container interior-page premium-page">
      <header className="page-intro">
        <p className="eyebrow micro">Membership</p>
        <h1>Premium<span className="accent">.</span></h1>
        <p>
          The app stays free to use. Premium removes the {freeSavedWorkoutLimit}-workout save cap.
          Upgrade uses Stripe Checkout. This page does not ask for a card.
        </p>
      </header>

      <ul className="premium-benefits">
        <li data-availability="now">
          <p className="micro premium-mark premium-mark-now">Included with Premium</p>
          <h2>Unlimited saved workouts</h2>
          <p>Free accounts keep {freeSavedWorkoutLimit} saved workouts. An active or trialing subscription removes that cap.</p>
        </li>
      </ul>

      <PremiumPreviewSwitch />

      <section className="account-panel premium-checkout" aria-labelledby="premium-checkout">
        <p className="micro account-panel-tag">Stripe Checkout</p>
        <h2 id="premium-checkout">{billingReady ? "Upgrade" : "Checkout isn’t configured"}</h2>
        <p>
          {billingReady
            ? `An active or trialing subscription removes the ${freeSavedWorkoutLimit}-workout save cap. Payment happens on Stripe, not on this page.`
            : "Billing secrets are not set, so checkout stays closed. Guests can still browse, build, and run workouts."}
        </p>
        {note && <p role="status">{note}</p>}
        {billingReady && (
          <div className="account-panel-actions">
            <form action="/api/stripe/checkout" method="post">
              <button className="button button-primary" type="submit">Upgrade with Stripe</button>
            </form>
          </div>
        )}
      </section>
    </div>
  );
}
