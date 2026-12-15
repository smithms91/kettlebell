"use client";

import { useEffect, useState } from "react";
import { freeSavedWorkoutLimit } from "@/billing/plan";

type Preview = { admin: true; premium: boolean };

export function PremiumPreviewSwitch() {
  const [preview, setPreview] = useState<Preview>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/plan-preview", { cache: "no-store", signal: controller.signal }).then(async (response) => {
      const body = await response.json().catch(() => undefined);
      if (body?.admin !== true) return;
      if (!response.ok) {
        setError(typeof body.error === "string" ? body.error : "Premium preview isn’t available right now.");
        return;
      }
      setPreview({ admin: true, premium: body.premium === true });
    }).catch(() => undefined);
    return () => controller.abort();
  }, []);

  async function choose(premium: boolean) {
    if (!preview || premium === preview.premium || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/plan-preview", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ premium: premium ? "on" : "off" }),
      });
      const body = await response.json().catch(() => undefined);
      if (!response.ok || (body?.premium !== true && body?.premium !== false)) {
        setError(typeof body?.error === "string" ? body.error : "Couldn’t update the preview. Please try again.");
        return;
      }
      setPreview({ admin: true, premium: body.premium === true });
    } catch {
      setError("Couldn’t update the preview. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!preview && !error) return null;

  return (
    <section className="account-panel premium-preview" aria-labelledby="premium-preview">
      <p className="micro account-panel-tag">This account</p>
      <h2 id="premium-preview">Premium preview</h2>
      <p>
        Premium on treats this account as Premium with no Stripe subscription, including unlimited saves, history, and sharing.
        Premium off is the free plan, including {freeSavedWorkoutLimit} saved workouts. Stripe cannot change this switch.
      </p>
      {preview && (
        <p role="status">
          {preview.premium
            ? "Premium is on for this account, with no Stripe subscription."
            : `Premium is off. This account is on the free plan, including ${freeSavedWorkoutLimit} saved workouts.`}
        </p>
      )}
      {preview && (
        <div className="premium-preview-switch" role="group" aria-label="Premium preview">
          <button type="button" className="button" aria-pressed={!preview.premium} disabled={busy} onClick={() => void choose(false)}>
            Premium off
          </button>
          <button type="button" className="button" aria-pressed={preview.premium} disabled={busy} onClick={() => void choose(true)}>
            Premium on
          </button>
        </div>
      )}
      {error && <p className="premium-preview-error" role="alert">{error}</p>}
    </section>
  );
}
