import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { freeSavedWorkoutLimit } from "@/billing/plan";

export const metadata: Metadata = {
  title: "Premium",
  description: `What Iron & Intent Premium includes. Free accounts keep ${freeSavedWorkoutLimit} saved workouts. Checkout is not open.`,
};

const benefits = [
  {
    id: "saves",
    availability: "now",
    mark: "Included with Premium",
    title: "Unlimited saved workouts",
    body: `Free accounts keep ${freeSavedWorkoutLimit} saved workouts. That cap is already enforced. Premium removes it.`,
  },
  {
    id: "history",
    availability: "now",
    mark: "On for signed-in accounts",
    title: "Workout history",
    body: "Finished and ended sessions are saved privately to your account. Checkout is still closed, so this is on before billing. It stays part of Premium.",
  },
  {
    id: "sharing",
    availability: "soon",
    mark: "Coming soon",
    title: "Sharing",
    body: "Send a workout to someone else. Saves stay private to your account until sharing exists.",
  },
  {
    id: "profile",
    availability: "soon",
    mark: "Coming soon",
    title: "Profile customization",
    body: "A display name of your own, separate from the Google account you use to sign in.",
  },
  {
    id: "timer",
    availability: "soon",
    mark: "Coming soon",
    title: "Extra timer options",
    body: "Sound cues for the start of work, rest, and the end of a round.",
  },
] as const;

export default function PremiumPage() {
  return (
    <div className="container interior-page premium-page">
      <header className="page-intro">
        <p className="eyebrow micro">Membership</p>
        <h1>Premium<span className="accent">.</span></h1>
        <p>
          Free accounts keep {freeSavedWorkoutLimit} saved workouts. Premium is the plan that removes that cap.
          The other benefits below are not built yet. Nothing on this page charges you.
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
          <dd>Not open</dd>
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

      <section className="account-panel premium-checkout" aria-labelledby="premium-checkout">
        <p className="micro account-panel-tag">No payment</p>
        <h2 id="premium-checkout">Checkout isn’t open</h2>
        <p>
          There is no subscription and no card form. Guests can still browse, build, and run workouts.
          Google sign-in is only for saving workouts to your account.
        </p>
        <div className="account-panel-actions">
          <Link href="/workout/build" className="button button-primary">
            Build a workout <ArrowRight size={18} aria-hidden="true" />
          </Link>
          <Link href="/history" className="secondary-link">Workout history</Link>
          <Link href="/my-workouts" className="secondary-link">My Workouts</Link>
        </div>
      </section>
    </div>
  );
}
