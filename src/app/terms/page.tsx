import type { Metadata } from "next";
import Link from "next/link";
import { SiteInfoPage } from "@/components/site-info-page";
import { freeSavedWorkoutLimit } from "@/billing/plan";

export const metadata: Metadata = {
  title: "Terms",
  description: "Terms for using KettleClub, including accounts, acceptable use, and Premium.",
};

export default function TermsPage() {
  return (
    <SiteInfoPage
      eyebrow="Legal"
      title="Terms"
      lead="These terms cover use of KettleClub at kettleclub.fit. They are written in plain language so they can be revised as the product changes."
    >
      <section>
        <h2>The service</h2>
        <p>
          KettleClub is a kettlebell training library. You can browse exercises and workouts, build a session, run it with the timer, and, with an account, save workouts and keep a history of sessions you finish or end.
        </p>
      </section>
      <section>
        <h2>Accounts</h2>
        <p>
          You can browse and build without an account. If you create an account, you are responsible for the sign-in you use and for activity on that account. Keep the account to yourself. We may suspend an account that breaks these terms.
        </p>
      </section>
      <section>
        <h2>Acceptable use</h2>
        <p>
          Use KettleClub for your own training. Do not interfere with the site, probe it for access you were not given, overload it, copy the library in bulk, or use it to break the law. Do not upload a name, picture, or other material you do not have the right to share.
        </p>
      </section>
      <section>
        <h2>Not medical advice</h2>
        <p>
          Exercise descriptions, sample workouts, and timers are training guidance, not medical advice. KettleClub does not diagnose, treat, or prescribe. You decide whether a movement is appropriate for you. Stop if something hurts, and talk with a qualified clinician before you train if you have a health concern.
        </p>
      </section>
      <section>
        <h2>Free plan</h2>
        <p>
          The free plan includes {freeSavedWorkoutLimit} saved workouts. Browsing, building, and running a session stay available. To save another workout after those {freeSavedWorkoutLimit} slots are full, delete one or move to Premium.
        </p>
      </section>
      <section>
        <h2>Premium</h2>
        <p>
          Premium is $5 a month. It removes the saved-workout cap. Payment is billed through Stripe. Checkout happens on Stripe, not on this site. An active or trialing subscription is Premium. If a payment fails or the subscription ends, the account returns to the free plan and the {freeSavedWorkoutLimit}-workout cap.
        </p>
        <p>
          To cancel, turn off renewal in Stripe before the next billing date. The Premium page shows the renewal or cancellation date while the subscription is active. After you cancel, Premium lasts through the period you already paid, then billing stops and the account is on the free plan again.
        </p>
      </section>
      <section>
        <h2>Your workouts and history</h2>
        <p>
          Saved workouts and session history belong to the account that stored them. They stay with that account.
        </p>
      </section>
      <section>
        <h2>Data</h2>
        <p>
          What we store, and what stays on your device, is described on the <Link href="/privacy">Privacy Policy</Link>. Questions about these terms can go to the <Link href="/contact">Contact</Link> page.
        </p>
      </section>
    </SiteInfoPage>
  );
}
