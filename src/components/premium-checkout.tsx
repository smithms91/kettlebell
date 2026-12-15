"use client";

import { useEffect, useState } from "react";
import { freeSavedWorkoutLimit } from "@/billing/plan";

type Ready = { premium: false } | { premium: true; message: string };

export function PremiumCheckout({ billingReady, note }: { billingReady: boolean; note?: string }) {
  const [membership, setMembership] = useState<"loading" | "error" | Ready>("loading");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/membership", { cache: "no-store", signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error("unavailable");
      const body: unknown = await response.json();
      if (!body || typeof body !== "object") throw new Error("unavailable");
      const record = body as { signedIn?: unknown; premium?: unknown; message?: unknown };
      if (record.signedIn === true && record.premium === true && typeof record.message === "string") {
        setMembership({ premium: true, message: record.message });
        return;
      }
      if (record.signedIn === false || (record.signedIn === true && record.premium === false)) {
        setMembership({ premium: false });
        return;
      }
      throw new Error("unavailable");
    }).catch(() => {
      if (!controller.signal.aborted) setMembership("error");
    });
    return () => controller.abort();
  }, []);

  if (membership === "loading") {
    return (
      <section className="account-panel premium-checkout" aria-labelledby="premium-checkout">
        <p className="micro account-panel-tag">Premium</p>
        <h2 id="premium-checkout">Membership</h2>
        <p role="status">Checking your membership…</p>
      </section>
    );
  }

  if (membership === "error") {
    return (
      <section className="account-panel premium-checkout" aria-labelledby="premium-checkout">
        <p className="micro account-panel-tag">Premium</p>
        <h2 id="premium-checkout">Membership</h2>
        <p role="alert">Couldn’t load your membership. Refresh this page to see whether Premium is active.</p>
      </section>
    );
  }

  if (membership.premium) {
    return (
      <section className="account-panel premium-checkout" aria-labelledby="premium-checkout">
        <p className="micro account-panel-tag">Premium</p>
        <h2 id="premium-checkout">You’re active.</h2>
        <p>{membership.message}</p>
        {note && <p role="status">{note}</p>}
      </section>
    );
  }

  return (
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
  );
}
