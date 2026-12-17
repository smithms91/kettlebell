"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { requestSignIn } from "@/components/sign-in-modal";
import { parseFavorite, parseFavoriteList, type SavedFavorite } from "@/workout/favorites";

const endpoint = "/api/favorites";

type State =
  | { status: "hidden" }
  | { status: "guest" }
  | { status: "ready"; favorite?: SavedFavorite };

export function FavoriteSaved({
  workoutId,
  title,
  activeLabel = "Favorited",
  guestAction = "link",
}: {
  workoutId?: string;
  title: string;
  activeLabel?: string;
  guestAction?: "link" | "modal";
}) {
  const [state, setState] = useState<State>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { cache: "no-store", signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error("Favorites unavailable");
      const body = await response.json();
      if (!body.enabled) {
        setState({ status: "hidden" });
        return;
      }
      if (!body.signedIn) {
        setState({ status: "guest" });
        return;
      }
      const favorites = parseFavoriteList(body.favorites) ?? [];
      const favorite = workoutId
        ? favorites.find((item) => item.kind === "saved" && item.workout.id === workoutId)
        : undefined;
      setState({ status: "ready", ...(favorite?.kind === "saved" ? { favorite } : {}) });
    }).catch(() => {
      if (!controller.signal.aborted) setState({ status: "hidden" });
    });
    return () => controller.abort();
  }, [workoutId]);

  async function toggle() {
    if (busy || state?.status !== "ready") return;
    setBusy(true);
    setError("");
    if (!workoutId) {
      setError("Save that workout before favoriting it.");
      setBusy(false);
      return;
    }
    try {
      if (state.favorite) {
        const response = await fetch(`${endpoint}?id=${encodeURIComponent(state.favorite.id)}`, { method: "DELETE" });
        if (!response.ok) {
          const result = await response.json();
          setError(result.error ?? "Couldn’t update that favorite. Please try again.");
          return;
        }
        setState({ status: "ready" });
        return;
      }
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: crypto.randomUUID(), kind: "saved", workoutId }),
      });
      const result = await response.json();
      const favorite = parseFavorite(result.favorite);
      if (!response.ok || favorite?.kind !== "saved" || favorite.workout.id !== workoutId) {
        setError(result.error ?? "Couldn’t update that favorite. Please try again.");
        return;
      }
      setState({ status: "ready", favorite });
    } catch {
      setError("Couldn’t confirm that change. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!state || state.status === "hidden") return null;
  if (state.status === "guest") {
    if (guestAction === "modal") {
      return <button type="button" className="button button-line" onClick={() => requestSignIn()}>Sign in to favorite</button>;
    }
    return <Link href="/my-workouts" className="button button-line">Sign in to favorite</Link>;
  }

  const pressed = !!state.favorite;
  return (
    <div className="favorite-premade">
      <button
        type="button"
        className="button button-line"
        aria-pressed={pressed}
        aria-label={pressed ? `Remove ${title} from favorites` : `Favorite ${title}`}
        disabled={busy}
        onClick={() => void toggle()}
      >
        {pressed ? activeLabel : "Favorite"}
      </button>
      {error && <p className="favorite-error" role="alert">{error}</p>}
    </div>
  );
}
