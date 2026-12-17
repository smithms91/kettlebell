"use client";

import { Star } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import type { AccountProfile } from "@/auth/account";
import { rememberSignOutPage } from "@/auth/remember-sign-out";
import { displayNameChanged, maxDisplayNameLength, parseDisplayName } from "@/auth/display-name";
import type { WorkoutProvider } from "@/auth/config";
import { formatChargeAmount, type BillingCharge, type BillingChargeStatus } from "@/billing/charges";
import { isPublicId, profilePath } from "@/auth/public-id";
import { ProviderButtons } from "@/components/sign-in-panel";

type Library =
  | { enabled: false }
  | { enabled: true; signedIn: false; providers: WorkoutProvider[] }
  | { enabled: true; signedIn: true; account: AccountProfile; plan: "free" | "premium" };

type Membership =
  | { state: "loading" }
  | { state: "error" }
  | {
    state: "ready";
    premium: boolean;
    message?: string;
    invoices: BillingCharge[];
    invoicesUnavailable: boolean;
  };

const statusLabel: Record<BillingChargeStatus, string> = {
  paid: "Paid",
  open: "Open",
  void: "Void",
  uncollectible: "Unpaid",
};

function when(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric",
  });
}

function AccountCard({ account, premium, onAccount }: {
  account: AccountProfile;
  premium: boolean;
  onAccount: (patch: { displayName?: string; publicId?: string }) => void;
}) {
  const router = useRouter();
  const shown = account.displayName ?? account.name;
  const initial = (shown ?? account.email).slice(0, 1).toUpperCase();
  const [value, setValue] = useState(account.displayName ?? "");
  const [status, setStatus] = useState("");
  const [nameError, setNameError] = useState("");
  const [saving, setSaving] = useState(false);
  const [opening, setOpening] = useState(false);

  useEffect(() => { setValue(account.displayName ?? ""); }, [account.displayName]);

  async function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const displayName = parseDisplayName(value);
    if (displayName === undefined) {
      setNameError(`Use a display name up to ${maxDisplayNameLength} characters.`);
      setStatus("");
      return;
    }
    setSaving(true);
    setNameError("");
    setStatus("");
    try {
      const response = await fetch("/api/account", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ displayName: displayName ?? "" }),
      });
      const body = await response.json().catch(() => undefined);
      if (!response.ok) {
        setNameError(typeof body?.error === "string" ? body.error : "Couldn’t save that name. Please try again.");
        return;
      }
      const saved = typeof body?.displayName === "string" ? body.displayName : undefined;
      const publicId = isPublicId(body?.publicId) ? body.publicId : account.publicId;
      onAccount({ displayName: saved, publicId });
      window.dispatchEvent(new Event(displayNameChanged));
      setStatus(saved ? "Display name saved." : "Display name removed.");
    } catch {
      setNameError("Couldn’t save that name. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function openProfile() {
    setOpening(true);
    setNameError("");
    try {
      const response = await fetch("/api/profile", { method: "POST" });
      const body = await response.json().catch(() => undefined);
      if (!response.ok || !isPublicId(body?.publicId)) {
        setNameError(typeof body?.error === "string" ? body.error : "Couldn’t open your profile. Please try again.");
        return;
      }
      onAccount({ displayName: account.displayName, publicId: body.publicId });
      router.push(profilePath(body.publicId));
    } catch {
      setNameError("Couldn’t open your profile. Please try again.");
    } finally {
      setOpening(false);
    }
  }

  return (
    <section className="workout-panel library-panel account-card" aria-label="Signed-in details">
      <div className="account-card-bar">
        <div className="account-identity">
          {account.avatarUrl
            ? <img className="account-avatar" src={account.avatarUrl} alt="" width={48} height={48} referrerPolicy="no-referrer" />
            : <span className="account-avatar account-avatar-fallback" aria-hidden="true">{initial}</span>}
          <div>
            <p className="account-label micro">Signed in</p>
            {shown ? (
              <p className="account-name">
                {shown}
                {premium && (
                  <span className="account-premium" title="Premium">
                    <Star aria-hidden="true" size={16} fill="currentColor" />
                    <span className="visually-hidden">Premium</span>
                  </span>
                )}
              </p>
            ) : null}
            <p className="account-email">{account.email}</p>
          </div>
        </div>
        <form action="/auth/sign-out" method="post" onSubmit={rememberSignOutPage}>
          <input type="hidden" name="next" value="" />
          <button type="submit" className="workout-control">Sign out</button>
        </form>
      </div>
      <form className="account-name-form" onSubmit={(event) => void saveName(event)}>
        <label>
          Display name
          <input
            value={value}
            maxLength={maxDisplayNameLength}
            autoComplete="nickname"
            placeholder={account.name ?? "Your name"}
            onChange={(event) => setValue(event.target.value)}
          />
        </label>
        <p>Saved on your account, separate from the Google account you use to sign in. This name and your picture show on your public profile. Saved workouts stay private.</p>
        <div className="account-name-actions">
          <button type="submit" className="button button-primary" disabled={saving}>Save name</button>
          {account.publicId
            ? <Link className="secondary-link" href={profilePath(account.publicId)}>View public profile</Link>
            : <button type="button" className="secondary-link" disabled={opening} onClick={() => void openProfile()}>View public profile</button>}
        </div>
        {status && <p role="status">{status}</p>}
        {nameError && <p className="workout-error" role="alert">{nameError}</p>}
      </form>
    </section>
  );
}

function AccountBilling() {
  const [membership, setMembership] = useState<Membership>({ state: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/membership", { cache: "no-store", signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error("unavailable");
      const body: unknown = await response.json();
      if (!body || typeof body !== "object") throw new Error("unavailable");
      const record = body as { signedIn?: unknown; premium?: unknown; message?: unknown; invoices?: unknown; invoicesUnavailable?: unknown };
      if (record.signedIn !== true) throw new Error("unavailable");
      const invoices = Array.isArray(record.invoices)
        ? record.invoices.flatMap((item) => {
          if (!item || typeof item !== "object") return [];
          const charge = item as Partial<BillingCharge>;
          if (typeof charge.id !== "string" || typeof charge.created !== "string" || typeof charge.amount !== "number"
            || typeof charge.currency !== "string" || (charge.status !== "paid" && charge.status !== "open" && charge.status !== "void" && charge.status !== "uncollectible")) return [];
          return [{
            id: charge.id,
            created: charge.created,
            amount: charge.amount,
            currency: charge.currency,
            status: charge.status,
            number: typeof charge.number === "string" ? charge.number : null,
            url: typeof charge.url === "string" ? charge.url : null,
          }];
        })
        : [];
      setMembership({
        state: "ready",
        premium: record.premium === true,
        ...(typeof record.message === "string" ? { message: record.message } : {}),
        invoices,
        invoicesUnavailable: record.invoicesUnavailable === true,
      });
    }).catch(() => {
      if (!controller.signal.aborted) setMembership({ state: "error" });
    });
    return () => controller.abort();
  }, []);

  return (
    <>
      <section className="workout-panel library-panel" aria-labelledby="subscription-title">
        <h2 id="subscription-title">Subscription</h2>
        {membership.state === "loading" && <p role="status">Checking your subscription…</p>}
        {membership.state === "error" && <p className="workout-error" role="alert">Couldn’t load your subscription. Refresh this page to try again.</p>}
        {membership.state === "ready" && (membership.premium
          ? <p>{membership.message ?? "Premium is active."}</p>
          : <p>You’re on the free plan. Premium removes the save cap. <Link href="/premium">See Premium</Link></p>)}
      </section>
      <section className="workout-panel library-panel" aria-labelledby="billing-title">
        <h2 id="billing-title">Billing history</h2>
        {membership.state === "loading" && <p role="status">Loading charges…</p>}
        {membership.state === "error" && <p className="workout-error" role="alert">Couldn’t load billing history.</p>}
        {membership.state === "ready" && membership.invoicesUnavailable && <p className="workout-error" role="alert">Couldn’t load billing history. Your subscription details above are still current.</p>}
        {membership.state === "ready" && !membership.invoicesUnavailable && membership.invoices.length === 0 && <p>No charges yet.</p>}
        {membership.state === "ready" && membership.invoices.length > 0 && (
          <ul className="library-list" role="list">
            {membership.invoices.map((invoice) => (
              <li key={invoice.id}>
                <div>
                  <h3>{invoice.number ?? "Charge"}</h3>
                  <p>{when(invoice.created)} · {statusLabel[invoice.status]}</p>
                </div>
                <div className="library-actions">
                  <p>{formatChargeAmount(invoice.amount, invoice.currency)}</p>
                  {invoice.url && <a href={invoice.url} target="_blank" rel="noreferrer">Receipt</a>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export function AccountSettings({ authNotice }: { authNotice?: string }) {
  const [library, setLibrary] = useState<Library>();
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/my-workouts", { cache: "no-store", signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error("unavailable");
      const body: unknown = await response.json();
      if (!body || typeof body !== "object") throw new Error("unavailable");
      const record = body as { enabled?: unknown; signedIn?: unknown; providers?: unknown; account?: AccountProfile; plan?: unknown };
      if (record.enabled === false) {
        setLibrary({ enabled: false });
        return;
      }
      if (record.signedIn === false && Array.isArray(record.providers)) {
        const providers = record.providers.filter((provider): provider is WorkoutProvider => provider === "google" || provider === "github");
        setLibrary({ enabled: true, signedIn: false, providers });
        return;
      }
      if (record.signedIn === true && record.account && typeof record.account.email === "string") {
        setLibrary({
          enabled: true,
          signedIn: true,
          account: record.account,
          plan: record.plan === "premium" ? "premium" : "free",
        });
        return;
      }
      throw new Error("unavailable");
    }).catch(() => { if (!controller.signal.aborted) setLoadError(true); });
    return () => controller.abort();
  }, [reload]);

  if (loadError) return <section className="workout-panel library-panel">
    <h2>Your profile is temporarily unavailable.</h2>
    <p>Your account was not changed.</p>
    <button className="workout-control" type="button" onClick={() => { setLoadError(false); setReload((value) => value + 1); }}>Retry</button>
  </section>;
  if (!library) return <p className="draft-notice" role="status">Loading your profile…</p>;
  if (!library.enabled) return <section className="workout-panel library-panel">
    <h2>Accounts aren’t configured in this preview.</h2>
    <p>You can still build and run workouts without signing in.</p>
  </section>;
  if (!library.signedIn) return (
    <section className="workout-panel library-panel">
      {authNotice && <p className="workout-error" role="alert">{authNotice}</p>}
      <h2>Sign in to open your profile</h2>
      <p>This page is private. Your public profile is a separate page.</p>
      <form className="sign-in-actions" action="/auth/start" method="post">
        <ProviderButtons providers={library.providers} from="account" />
      </form>
    </section>
  );

  return (
    <div className="library-layout">
      {authNotice && <p className="workout-error" role="alert">{authNotice}</p>}
      <AccountCard account={library.account} premium={library.plan === "premium"} onAccount={(patch) => {
        setLibrary((current) => {
          if (!current?.enabled || !current.signedIn) return current;
          const next = { ...current.account };
          if (patch.displayName) next.displayName = patch.displayName;
          else delete next.displayName;
          if (patch.publicId) next.publicId = patch.publicId;
          return { ...current, account: next };
        });
      }} />
      <AccountBilling />
    </div>
  );
}
