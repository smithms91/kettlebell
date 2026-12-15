import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { readBillingConfig } from "@/billing/config";
import { freeSavedWorkoutLimit } from "@/billing/plan";
import { PremiumPreviewSwitch } from "@/components/premium-preview-switch";

export const metadata: Metadata = {
  title: "Premium",
  description: `What Iron & Intent Premium includes. Free accounts keep ${freeSavedWorkoutLimit} saved workouts. Upgrade uses Stripe Checkout.`,
};

const benefits = [
  {
    id: "saves",
    availability: "now",
    mark: "Included with Premium",
    title: "Unlimited saved workouts",
    body: `Free accounts keep ${freeSavedWorkoutLimit} saved workouts. An active or trialing subscription removes that cap.`,
  },
  {
    id: "history",
    availability: "now",
    mark: "On for signed-in accounts",
    title: "Workout history",
    body: "Finished and ended sessions are saved privately to your account. History stays on for every signed-in account.",
  },
  {
    id: "sharing",
    availability: "now",
    mark: "On",
    title: "Sharing",
    body: "A private link opens one saved workout or history session for anyone who has it. Checkout is still closed. Sharing is not locked behind Premium.",
  },
  {
    id: "profile",
    availability: "now",
    mark: "On for signed-in accounts",
    title: "Display name",
    body: "Choose a name saved on your account, separate from the Google account you use to sign in. It appears on your public profile with your picture and completed workouts. Edit the name in My Workouts.",
  },
  {
    id: "timer",
    availability: "soon",
    mark: "Coming soon",
    title: "Extra timer options",
    body: "Sound cues for the start of work, rest, and the end of a round.",
  },
] as const;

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
          Free accounts keep {freeSavedWorkoutLimit} saved workouts. Premium is the plan that removes that cap.
          Upgrade uses Stripe Checkout. This page does not ask for a card.
        </p>
      </header>

      <dl className="detail-stats premium-stats">
        <div>
          <dt>Free</dt>
          <dd>{freeSavedWorkoutLimit} saves</dd>
        </div>
        <div>
          <dt>Premium</dt>
          <dd>No save cap</dd>
        </div>
        <div>
          <dt>Checkout</dt>
          <dd>Stripe</dd>
        </div>
      </dl>

      <ul className="premium-benefits">
        {benefits.map((benefit) => (
          <li key={benefit.id} data-availability={benefit.availability}>
            <p className={`micro premium-mark premium-mark-${benefit.availability}`}>{benefit.mark}</p>
            <h2>{benefit.title}</h2>
            <p>{benefit.body}</p>
          </li>
        ))}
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
        <div className="account-panel-actions">
          {billingReady && (
            <form action="/api/stripe/checkout" method="post">
              <button className="button button-primary" type="submit">Upgrade with Stripe</button>
            </form>
          )}
          <Link href="/workout/build" className={billingReady ? "secondary-link" : "button button-primary"}>
            Build a workout {billingReady ? null : <ArrowRight size={18} aria-hidden="true" />}
          </Link>
          <Link href="/history" className="secondary-link">Workout history</Link>
          <Link href="/my-workouts" className="secondary-link">My Workouts</Link>
        </div>
      </section>
    </div>
  );
}
