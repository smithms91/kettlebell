"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { WorkoutProvider } from "@/auth/config";
import { ShareLinkButton } from "@/components/share-link-button";
import { modeLabels } from "@/workout/mode-labels";
import type { HistorySession, SessionMode } from "@/workout/history";
import { formatElapsed } from "@/workout/timer";

const endpoint = "/api/workout-history";

type History =
  | { enabled: false }
  | { enabled: true; signedIn: false; providers: WorkoutProvider[] }
  | { enabled: true; signedIn: true; sessions: HistorySession[] };

function modeLabel(mode: SessionMode) {
  if (mode === "emom") return modeLabels.emom;
  if (mode === "intervals") return modeLabels.workRest;
  return modeLabels.forTime;
}

function when(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString(undefined, {
    month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  });
}

export function WorkoutHistory({ authNotice }: { authNotice?: string }) {
  const [history, setHistory] = useState<History>();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { cache: "no-store", signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error("History unavailable");
      setHistory(await response.json());
    }).catch(() => { if (!controller.signal.aborted) setLoadError(true); });
    return () => controller.abort();
  }, [reload]);

  async function remove(session: HistorySession) {
    if (busyRef.current || !window.confirm(`Delete “${session.name}” from your history?`)) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`${endpoint}?id=${session.id}`, { method: "DELETE" });
      if (!response.ok) {
        const result = await response.json();
        setError(result.error ?? "Couldn’t delete that session. Please try again.");
        return;
      }
      setHistory((current) => current?.enabled && current.signedIn
        ? { ...current, sessions: current.sessions.filter((value) => value.id !== session.id) }
        : current);
      setMessage(`Deleted ${session.name}.`);
    } catch {
      setError("Couldn’t confirm the deletion. Please try again.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  if (loadError) return <section className="workout-panel library-panel">
    <h2>History is temporarily unavailable.</h2>
    <p>Your saved sessions were not changed.</p>
    <button className="workout-control" type="button" onClick={() => { setLoadError(false); setReload((value) => value + 1); }}>Retry</button>
  </section>;
  if (!history) return <p className="draft-notice" role="status">Loading history…</p>;
  if (!history.enabled) return <section className="workout-panel library-panel">
    <h2>Accounts aren’t configured in this preview.</h2>
    <p>You can still build and run workouts without signing in.</p>
    <Link href="/workout/build" className="button button-primary">Back to builder</Link>
  </section>;
  if (!history.signedIn) return (
    <section className="workout-panel library-panel">
      {authNotice && <p className="workout-error" role="alert">{authNotice}</p>}
      <h2>Sign in to keep workout history</h2>
      <p>Finished and ended sessions stay private on your account. You can still train without signing in.</p>
      <form className="library-actions" action="/auth/start" method="post">
        <input type="hidden" name="from" value="history" />
        {history.providers.map((provider) => <button key={provider} type="submit" className="button button-primary" name="provider" value={provider}>
          Continue with {provider === "google" ? "Google" : "GitHub"}
        </button>)}
      </form>
      <Link href="/workout/build" className="secondary-link">Back to builder</Link>
    </section>
  );

  return (
    <div className="library-layout">
      {message && <p role="status" className="draft-notice">{message}</p>}
      {error && <p role="alert" className="workout-error">{error}</p>}
      <section className="workout-panel library-panel" aria-labelledby="history-list">
        <h2 id="history-list">Recent sessions</h2>
        <p>This list stays private, including sessions you ended early. Completed workouts can also appear on your public profile. Copy link opens that one session for anyone who has the link.</p>
        {history.sessions.length ? <ul className="library-list" role="list">
          {history.sessions.map((session) => <li key={session.id}>
            <div>
              <h3>{session.name}</h3>
              <p>
                {session.outcome === "completed" ? "Complete" : "Ended early"} · {modeLabel(session.mode)} · {formatElapsed(session.elapsedSeconds * 1000)}
                {session.exerciseNames.length ? ` · ${session.exerciseNames.length} ${session.exerciseNames.length === 1 ? "exercise" : "exercises"}` : " · Timer only"}
              </p>
              <p>{when(session.completedAt)}</p>
            </div>
            <div className="library-actions">
              <ShareLinkButton kind="history_session" id={String(session.id)} name={session.name} disabled={busy} />
              <button type="button" className="workout-control" aria-label={`Delete ${session.name} from history`} disabled={busy} onClick={() => void remove(session)}>Delete</button>
            </div>
          </li>)}
        </ul> : <p>No sessions yet. Finish a workout while signed in and it will show up here.</p>}
      </section>
    </div>
  );
}
