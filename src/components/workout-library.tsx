"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import type { AccountProfile } from "@/auth/account";
import type { WorkoutProvider } from "@/auth/config";
import type { AccountPlan } from "@/billing/plan";
import { defaultDraft } from "@/workout/draft";
import { updateDraft, useWorkoutDraft } from "@/workout/draft-store";
import { parseFavorite, parseFavoriteList, type WorkoutFavorite } from "@/workout/favorites";
import { modeLabels } from "@/workout/mode-labels";
import { quickRepeatFromSaved, writeQuickRepeat } from "@/workout/quick-repeat";
import { maxSavedDescriptionLength, maxSavedNameLength, parseSavedDescription, parseSavedDraft, type SavedWorkout } from "@/workout/saved-workout";
import { formatRemaining } from "@/workout/timer";
import { ShareLinkButton } from "@/components/share-link-button";
import { LibrarySignIn } from "@/components/sign-in-choices";
import { UpgradePrompt } from "@/components/upgrade-prompt";
import { WorkoutFavorites } from "@/components/workout-favorites";


const endpoint = "/api/my-workouts";
const favoritesEndpoint = "/api/favorites";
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

export function WorkoutLibrary({ fromBuilder, editingId, authNotice }: { fromBuilder: boolean; editingId?: string; authNotice?: string }) {
  const router = useRouter();
  const { draft, storage } = useWorkoutDraft();
  const [library, setLibrary] = useState<Library>();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<"private" | "public">("private");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [favorites, setFavorites] = useState<WorkoutFavorite[]>();
  const [favoritesError, setFavoritesError] = useState(false);
  const [updatedHref, setUpdatedHref] = useState("");
  const busyRef = useRef(false);
  const pending = useRef<Pending>(undefined);
  const prompted = useRef(false);
  const filledEdit = useRef<string | undefined>(undefined);
  const editing = library?.enabled && library.signedIn && editingId
    ? library.workouts.find((workout) => workout.id === editingId)
    : undefined;
  const builderHref = editingId ? `/workout/build?edit=${encodeURIComponent(editingId)}` : "/workout/build";
  const returnAfterSignIn = editingId ? `/my-workouts?from=builder&edit=${encodeURIComponent(editingId)}` : undefined;

  useEffect(() => {
    const controller = new AbortController();
    setFavoritesError(false);
    fetch(endpoint, { cache: "no-store", signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error("Library unavailable");
      setLibrary(await response.json());
    }).catch(() => { if (!controller.signal.aborted) setLoadError(true); });
    fetch(favoritesEndpoint, { cache: "no-store", signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error("Favorites unavailable");
      const body = await response.json();
      if (!body?.enabled || !body.signedIn) {
        setFavorites([]);
        return;
      }
      const parsed = parseFavoriteList(body.favorites);
      if (!parsed) {
        setFavoritesError(true);
        return;
      }
      setFavorites(parsed);
    }).catch(() => { if (!controller.signal.aborted) setFavoritesError(true); });
    return () => controller.abort();
  }, [reload]);

  useEffect(() => {
    if (prompted.current || !fromBuilder || editing || !library?.enabled || !library.signedIn || library.canSave) return;
    prompted.current = true;
    setUpgradeOpen(true);
  }, [fromBuilder, library, editing]);

  useEffect(() => {
    if (!editing || filledEdit.current === editing.id) return;
    filledEdit.current = editing.id;
    setName(editing.name);
    setDescription(editing.description);
    setVisibility(editing.isPublic ? "public" : "private");
  }, [editing]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const workout = parseSavedDraft(draft);
    const savedDescription = parseSavedDescription(description);
    if (busyRef.current || !workout || !name.trim()) return;
    if (savedDescription === undefined) {
      setError("Keep the description to one short sentence, or leave it blank.");
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    setUpdatedHref("");
    try {
      const signature = JSON.stringify({ name: name.trim(), description: savedDescription, draft: workout, editingId: editing?.id });
      const requestId = editing?.id ?? (pending.current = pendingSave(signature, pending.current)).id;
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: requestId, name: name.trim(), description: savedDescription, draft: workout, visibility }),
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
      const revised = !!editing && editing.id === saved.id;
      setLibrary((current) => current?.enabled && current.signedIn ? {
        ...current,
        workouts: current.workouts.some((value) => value.id === saved.id)
          ? current.workouts.map((value) => value.id === saved.id ? saved : value)
          : [saved, ...current.workouts],
        savedCount: current.workouts.some((value) => value.id === saved.id) ? current.savedCount : current.savedCount + 1,
        canSave: current.savedLimit === null || (current.workouts.some((value) => value.id === saved.id)
          ? current.canSave
          : current.savedCount + 1 < current.savedLimit),
      } : current);
      if (!revised) {
        setName("");
        setDescription("");
        setVisibility("private");
      }
      const publicId = library?.enabled && library.signedIn ? library.account.publicId : undefined;
      setUpdatedHref(revised && saved.isPublic && publicId ? `/workouts/member/${publicId}/${saved.id}` : "");
      setMessage(revised
        ? `Updated ${saved.name}. The list shows this version.`
        : saved.isPublic
          ? `Saved ${saved.name}. It’s public on the workouts page.`
          : `Saved ${saved.name}. Only you can see it.`);
      pending.current = undefined;
      try { sessionStorage.removeItem(pendingKey); } catch {}
    } catch {
      setError("Couldn’t confirm the save. Nothing was saved to your account. You can retry.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function setSharing(workout: SavedWorkout, next: "private" | "public") {
    if (busyRef.current || workout.isPublic === (next === "public")) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: workout.id, visibility: next }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? "Couldn’t update that workout. Please try again.");
        return;
      }
      const saved = result.workout as SavedWorkout;
      setLibrary((current) => {
        if (!current?.enabled || !current.signedIn) return current;
        return { ...current, workouts: current.workouts.map((value) => value.id === saved.id ? saved : value) };
      });
      setFavorites((current) => current?.map((item) => item.kind === "saved" && item.workout.id === saved.id
        ? { ...item, workout: saved } : item));
      setMessage(saved.isPublic ? `${saved.name} is public on the workouts page.` : `${saved.name} is private.`);
    } catch {
      setError("Couldn’t confirm that change. Please try again.");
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
      setFavorites((current) => current?.filter((item) => item.kind !== "saved" || item.workout.id !== workout.id));
      setMessage(`Deleted ${workout.name}.`);
    } catch {
      setError("Couldn’t confirm the deletion. Please try again.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function favoriteFor(workout: SavedWorkout) {
    return favorites?.find((item) => item.kind === "saved" && item.workout.id === workout.id);
  }

  async function toggleFavorite(workout: SavedWorkout) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    const existing = favoriteFor(workout);
    try {
      if (existing) {
        const response = await fetch(`${favoritesEndpoint}?id=${encodeURIComponent(existing.id)}`, { method: "DELETE" });
        if (!response.ok) {
          const result = await response.json();
          setError(result.error ?? "Couldn’t update that favorite. Please try again.");
          return;
        }
        setFavorites((current) => current?.filter((item) => item.id !== existing.id));
        setMessage(`Removed ${workout.name} from favorites.`);
        return;
      }
      const response = await fetch(favoritesEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: crypto.randomUUID(), kind: "saved", workoutId: workout.id }),
      });
      const result = await response.json();
      const saved = parseFavorite(result.favorite);
      if (!response.ok || saved?.kind !== "saved") {
        setError(result.error ?? "Couldn’t update that favorite. Please try again.");
        return;
      }
      setFavorites((current) => [saved, ...(current ?? []).filter((item) => item.kind !== "saved" || item.workout.id !== workout.id)]);
      setMessage(`Added ${workout.name} to favorites.`);
    } catch {
      setError("Couldn’t confirm that change. Please try again.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function removeFavorite(favorite: WorkoutFavorite) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    const name = favorite.kind === "saved" ? favorite.workout.name : favorite.title;
    try {
      const response = await fetch(`${favoritesEndpoint}?id=${encodeURIComponent(favorite.id)}`, { method: "DELETE" });
      if (!response.ok) {
        const result = await response.json();
        setError(result.error ?? "Couldn’t update that favorite. Please try again.");
        return;
      }
      setFavorites((current) => current?.filter((item) => item.id !== favorite.id));
      setMessage(`Removed ${name} from favorites.`);
    } catch {
      setError("Couldn’t confirm that change. Please try again.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function startAgain(favorite: Extract<WorkoutFavorite, { kind: "saved" }>) {
    try {
      writeQuickRepeat(sessionStorage, quickRepeatFromSaved(favorite.workout));
    } catch {
      setError("This browser couldn’t keep that workout long enough to start it.");
      return;
    }
    router.push("/workout/run?repeat=saved");
  }

  function open(workout: SavedWorkout) {
    if (JSON.stringify(draft) !== JSON.stringify(defaultDraft) && JSON.stringify(draft) !== JSON.stringify(workout.draft)
      && !window.confirm("Load this workout into the builder? It will replace the workout currently in the builder.")) return;
    updateDraft(() => workout.draft);
    router.push(`/workout/build?edit=${encodeURIComponent(workout.id)}`);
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
    <LibrarySignIn
      providers={library.providers}
      from={fromBuilder ? "builder" : "library"}
      next={returnAfterSignIn}
      disabled={fromBuilder && storage !== "saved"}
      notice={authNotice}
      extra={fromBuilder && storage !== "saved" && storage !== "loading" ? "This tab couldn’t keep your workout. Go back to the builder to keep training without signing in." : undefined}
    />
  );
  return (
    <div className="library-layout">
      {authNotice && <p className="workout-error" role="alert">{authNotice}</p>}
      <div className="library-actions">
        <Link href={builderHref} className="secondary-link">Back to builder</Link>
      </div>
      {fromBuilder && <section className="workout-panel library-panel">
        <h2>{editing ? "Save changes" : "Save workout"}</h2>
        <p>{editing
          ? `This updates ${editing.name}: the name, exercises, reps, and timer stay on that same workout.`
          : "Name this workout, add an optional short description, then choose private or public. Private stays in My Workouts. Public appears on the workouts page with your display name, or your sign-in name if you haven’t set one. Leave the description blank to show only the exercises."}</p>
        {storage === "loading" ? <p role="status">Loading workout…</p>
          : !library.canSave && !editing ? <SaveCapPanel limit={library.freeSavedLimit} />
          : parseSavedDraft(draft) ? (
          <form className="library-actions library-save" onSubmit={save}>
            <label>Workout name<input required maxLength={maxSavedNameLength} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Lower body A" /></label>
            <label className="library-description">Description
              <input maxLength={maxSavedDescriptionLength} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Optional. One short sentence." autoComplete="off" />
            </label>
            <label className="library-visibility">Who can see it
              <select value={visibility} onChange={(event) => setVisibility(event.target.value === "public" ? "public" : "private")}>
                <option value="private">Private</option>
                <option value="public">Public</option>
              </select>
            </label>
            <button type="submit" className="button button-primary" disabled={busy || !name.trim()}>{editing ? "Save changes" : "Save workout"}</button>
          </form>
        ) : <p>Set up a valid workout in the builder before saving.</p>}
      </section>}
      {message && <p role="status" className="draft-notice">{message}{updatedHref && <> <Link href={updatedHref}>View workout</Link></>}</p>}
      {error && <p role="alert" className="workout-error">{error}</p>}
      {favoritesError ? <section className="workout-panel library-panel" aria-labelledby="favorites">
        <h2 id="favorites">Favorites</h2>
        <p>Favorites are temporarily unavailable. Your saved workouts were not changed.</p>
        <button className="workout-control" type="button" onClick={() => setReload((value) => value + 1)}>Retry</button>
      </section> : favorites ? <WorkoutFavorites favorites={favorites} busy={busy} onStartSaved={startAgain} onRemove={(favorite) => void removeFavorite(favorite)} />
        : <p className="draft-notice" role="status">Loading favorites…</p>}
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
            <div>
              <h3>{workout.name}</h3>
              <p>{workout.isPublic ? "Public" : "Private"} · {describe(workout)}</p>
              {workout.description && <p>{workout.description}</p>}
            </div>
            <div className="library-actions">
              <button type="button" className="workout-control" aria-pressed={!!favoriteFor(workout)} aria-label={favoriteFor(workout) ? `Remove ${workout.name} from favorites` : `Favorite ${workout.name}`} disabled={busy || !favorites} onClick={() => void toggleFavorite(workout)}>
                {favoriteFor(workout) ? "Favorited" : "Favorite"}
              </button>
              <button type="button" className="workout-control" disabled={busy} onClick={() => void setSharing(workout, workout.isPublic ? "private" : "public")}>
                {workout.isPublic ? "Make private" : "Make public"}
              </button>
              <button type="button" className="workout-control" aria-label={`Edit ${workout.name}`} disabled={storage === "loading" || busy} onClick={() => open(workout)}>Edit workout</button>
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
