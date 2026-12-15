import type { Metadata } from "next";
import { readBillingConfig } from "@/billing/config";
import { freeSavedWorkoutLimit } from "@/billing/plan";
import { PremiumCheckout } from "@/components/premium-checkout";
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
          An active subscription shows its renewal or cancellation date here. This page does not ask for a card.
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

      <PremiumCheckout billingReady={billingReady} note={note} />
    </div>
  );
}
