"use client";

import { Star } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import type { AccountProfile } from "@/auth/account";
import { displayNameChanged, maxDisplayNameLength, parseDisplayName } from "@/auth/display-name";
import { isPublicId, profilePath } from "@/auth/public-id";
import type { WorkoutProvider } from "@/auth/config";
import type { AccountPlan } from "@/billing/plan";
import { defaultDraft } from "@/workout/draft";
import { updateDraft, useWorkoutDraft } from "@/workout/draft-store";
import { modeLabels } from "@/workout/mode-labels";
import { maxSavedNameLength, parseSavedDraft, type SavedWorkout } from "@/workout/saved-workout";
import { formatRemaining } from "@/workout/timer";
import { ProfileMembership } from "@/components/profile-membership";
import { ShareLinkButton } from "@/components/share-link-button";
import { UpgradePrompt } from "@/components/upgrade-prompt";


const endpoint = "/api/my-workouts";
type SignedInLibrary = {
  enabled: true;
  signedIn: true;
  account: AccountProfile;
  workouts: SavedWorkout[];
  plan: AccountPlan;
  savedLimit: number | null;
  savedCount: number;
  canSave: boolean;
  freeSavedLimit: number;
};
type Library = { enabled: false } | { enabled: true; signedIn: false; providers: WorkoutProvider[] } | SignedInLibrary;

type Pending = { signature: string; id: string };
const pendingKey = "iron-intent.pending-workout-save";

function pendingSave(signature: string, previous: Pending | undefined): Pending {
  if (previous?.signature === signature) return previous;
  try {
    const stored = JSON.parse(sessionStorage.getItem(pendingKey) ?? "null");
    if (stored?.signature === signature && typeof stored.id === "string") return stored;
  } catch { /* The same-tab ref still handles retries if storage is blocked. */ }
  const pending = { signature, id: crypto.randomUUID() };
  try { sessionStorage.setItem(pendingKey, JSON.stringify(pending)); } catch {}
  return pending;
}

function describe({ draft }: SavedWorkout) {
  const timer = draft.mode === "intervals"
    ? `${modeLabels.workRest} · ${draft.intervals.workSeconds}s on / ${draft.intervals.restSeconds}s off · ${draft.intervals.rounds} rounds`
    : `${draft.mode === "emom" ? modeLabels.emom : modeLabels.forTime} · ${formatRemaining(draft.durationSeconds * 1000)}`;
  return `${draft.exerciseIds.length} ${draft.exerciseIds.length === 1 ? "exercise" : "exercises"} · ${timer}`;
}


function SaveCapPanel({ limit }: { limit: number }) {
  return (
    <div className="account-panel upgrade-panel" role="status">
      <p className="micro account-panel-tag">Free plan</p>
      <h3>You’ve reached {limit} saved workouts</h3>
      <p>Delete one to free a slot. Premium removes the save cap. Checkout isn’t open yet.</p>
      <div className="account-panel-actions">
        <Link href="/premium" className="button button-primary">See Premium</Link>
      </div>
    </div>
  );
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
    <section className="workout-panel library-panel account-card" aria-label="Account">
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
            <ProfileMembership />
          </div>
        </div>
        <form action="/auth/sign-out" method="post">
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

export function WorkoutLibrary({ fromBuilder, authNotice }: { fromBuilder: boolean; authNotice?: string }) {
  const router = useRouter();
  const { draft, storage } = useWorkoutDraft();
  const [library, setLibrary] = useState<Library>();
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const busyRef = useRef(false);
  const pending = useRef<Pending>(undefined);
  const prompted = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { cache: "no-store", signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error("Library unavailable");
      setLibrary(await response.json());
    }).catch(() => { if (!controller.signal.aborted) setLoadError(true); });
    return () => controller.abort();
  }, [reload]);

  useEffect(() => {
    if (prompted.current || !fromBuilder || !library?.enabled || !library.signedIn || library.canSave) return;
    prompted.current = true;
    setUpgradeOpen(true);
  }, [fromBuilder, library]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const workout = parseSavedDraft(draft);
    if (busyRef.current || !workout || !name.trim()) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const signature = JSON.stringify({ name: name.trim(), draft: workout });
      pending.current = pendingSave(signature, pending.current);
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: pending.current.id, name: name.trim(), draft: workout }),
      });
      const result = await response.json();
      if (!response.ok) {
        if (result.code === "saved_workout_limit" && typeof result.savedCount === "number") {
          setLibrary((current) => current?.enabled && current.signedIn ? {
            ...current,
            plan: result.plan ?? current.plan,
            savedLimit: result.savedLimit ?? current.savedLimit,
            savedCount: result.savedCount,
            canSave: false,
            freeSavedLimit: result.freeSavedLimit ?? current.freeSavedLimit,
          } : current);
          setUpgradeOpen(true);
          return;
        }
        setError(result.error ?? "Couldn’t save your workout. Nothing was saved to your account.");
        return;
      }
      const saved = result.workout as SavedWorkout;
      setLibrary((current) => current?.enabled && current.signedIn ? {
        ...current,
        workouts: [saved, ...current.workouts.filter((value) => value.id !== saved.id)],
        savedCount: current.workouts.some((value) => value.id === saved.id) ? current.savedCount : current.savedCount + 1,
        canSave: current.savedLimit === null || (current.workouts.some((value) => value.id === saved.id)
          ? current.canSave
          : current.savedCount + 1 < current.savedLimit),
      } : current);
      setName("");
      setMessage(`Saved ${saved.name}.`);
      pending.current = undefined;
      try { sessionStorage.removeItem(pendingKey); } catch {}
    } catch {
      setError("Couldn’t confirm the save. Nothing was saved to your account. You can retry.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function remove(workout: SavedWorkout) {
    if (busyRef.current || !window.confirm(`Delete “${workout.name}” from My Workouts?`)) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`${endpoint}?id=${encodeURIComponent(workout.id)}`, { method: "DELETE" });
      if (!response.ok) {
        const result = await response.json();
        setError(result.error ?? "Couldn’t delete that workout. Please try again.");
        return;
      }
      setLibrary((current) => {
        if (!current?.enabled || !current.signedIn) return current;
        const workouts = current.workouts.filter((value) => value.id !== workout.id);
        const savedCount = Math.max(0, current.savedCount - 1);
        return {
          ...current,
          workouts,
          savedCount,
          canSave: current.savedLimit === null || savedCount < current.savedLimit,
        };
      });
      setMessage(`Deleted ${workout.name}.`);
    } catch {
      setError("Couldn’t confirm the deletion. Please try again.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function open(workout: SavedWorkout) {
    if (JSON.stringify(draft) !== JSON.stringify(defaultDraft) && JSON.stringify(draft) !== JSON.stringify(workout.draft)
      && !window.confirm("Load this workout into the builder? It will replace the workout currently in the builder.")) return;
    updateDraft(() => workout.draft);
    router.push("/workout/build");
  }

  if (loadError) return <section className="workout-panel library-panel">
    <h2>My Workouts is temporarily unavailable.</h2>
    <p>Your saved workouts were not changed.</p>
    <button className="workout-control" type="button" onClick={() => { setLoadError(false); setReload((value) => value + 1); }}>Retry</button>
    <Link href="/workout/build" className="secondary-link">Back to builder</Link>
  </section>;
  if (!library) return <p className="draft-notice" role="status">Loading My Workouts…</p>;
  if (!library.enabled) return <section className="workout-panel library-panel">
    <h2>Accounts aren’t configured in this preview.</h2>
    <p>You can still build and run workouts without signing in.</p>
    <Link href="/workout/build" className="button button-primary">Back to builder</Link>
  </section>;
  if (!library.signedIn) return (
    <section className="workout-panel library-panel">
      {authNotice && <p className="workout-error" role="alert">{authNotice}</p>}
      <h2>Sign in to save workouts</h2>
      <p>Your saved workouts are private. You can still train without an account.</p>
      {fromBuilder && storage !== "saved" && storage !== "loading" && <p className="workout-error">This tab couldn’t keep your workout. Go back to the builder to keep training without signing in.</p>}
      <form className="library-actions" action="/auth/start" method="post">
        <input type="hidden" name="from" value={fromBuilder ? "builder" : "library"} />
        {library.providers.map((provider) => <button key={provider} type="submit" className="button button-primary" name="provider" value={provider}
          disabled={fromBuilder && storage !== "saved"}>Continue with {provider === "google" ? "Google" : "GitHub"}</button>)}
      </form>
      <Link href="/workout/build" className="secondary-link">Back to builder</Link>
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
      <div className="library-actions">
        <Link href="/workout/build" className="secondary-link">Back to builder</Link>
      </div>
      {fromBuilder && <section className="workout-panel library-panel">
        <h2>Save workout</h2>
        <p>Name this workout and save it to your account with the current exercises and timer settings.</p>
        {storage === "loading" ? <p role="status">Loading workout…</p>
          : !library.canSave ? <SaveCapPanel limit={library.freeSavedLimit} />
          : parseSavedDraft(draft) ? (
          <form className="library-actions library-save" onSubmit={save}>
            <label>Workout name<input required maxLength={maxSavedNameLength} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Lower body A" /></label>
            <button type="submit" className="button button-primary" disabled={busy || !name.trim()}>Save workout</button>
          </form>
        ) : <p>Set up a valid workout in the builder before saving.</p>}
      </section>}
      {message && <p role="status" className="draft-notice">{message}</p>}
      {error && <p role="alert" className="workout-error">{error}</p>}
      <section className="workout-panel library-panel" aria-labelledby="saved-workouts">
        <div className="library-heading">
          <h2 id="saved-workouts">Saved workouts</h2>
          {library.savedLimit !== null && (
            <p className="micro library-quota">{library.savedCount} of {library.savedLimit} free saves</p>
          )}
        </div>
        {!library.canSave && !fromBuilder && <SaveCapPanel limit={library.freeSavedLimit} />}
        {library.workouts.length ? <ul className="library-list" role="list">
          {library.workouts.map((workout) => <li key={workout.id}>
            <div><h3>{workout.name}</h3><p>{describe(workout)}</p></div>
            <div className="library-actions">
              <button type="button" className="workout-control" aria-label={`Open ${workout.name} in builder`} disabled={storage === "loading" || busy} onClick={() => open(workout)}>Open in builder</button>
              <ShareLinkButton kind="saved_workout" id={workout.id} name={workout.name} disabled={busy} />
              <button type="button" className="workout-control" aria-label={`Delete ${workout.name}`} disabled={busy} onClick={() => void remove(workout)}>Delete</button>
            </div>
          </li>)}
        </ul> : <p>No saved workouts yet. Build a workout, then choose Save workout.</p>}
      </section>
      <UpgradePrompt open={upgradeOpen} limit={library.freeSavedLimit} onClose={() => setUpgradeOpen(false)} />
    </div>
  );
}
