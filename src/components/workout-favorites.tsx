"use client";

import { Play } from "lucide-react";
import Link from "next/link";
import { modeLabels } from "@/workout/mode-labels";
import type { WorkoutFavorite } from "@/workout/favorites";
import { formatRemaining } from "@/workout/timer";

function savedLine(favorite: Extract<WorkoutFavorite, { kind: "saved" }>) {
  const { draft } = favorite.workout;
  const timer = draft.mode === "intervals"
    ? `${modeLabels.workRest} · ${draft.intervals.workSeconds}s on / ${draft.intervals.restSeconds}s off · ${draft.intervals.rounds} rounds`
    : `${draft.mode === "emom" ? modeLabels.emom : modeLabels.forTime} · ${formatRemaining(draft.durationSeconds * 1000)}`;
  const count = draft.exerciseIds.length;
  return `${count} ${count === 1 ? "exercise" : "exercises"} · ${timer}`;
}

export function WorkoutFavorites({ favorites, busy, onStartSaved, onRemove }: {
  favorites: readonly WorkoutFavorite[];
  busy: boolean;
  onStartSaved: (favorite: Extract<WorkoutFavorite, { kind: "saved" }>) => void;
  onRemove: (favorite: WorkoutFavorite) => void;
}) {
  return (
    <section className="workout-panel library-panel" aria-labelledby="favorites">
      <div className="library-heading">
        <h2 id="favorites">Favorites</h2>
      </div>
      <p>Saved workouts and pre-made workouts you want to repeat. Starting one again uses its exercises and reps.</p>
      {favorites.length ? <ul className="library-list" role="list">
        {favorites.map((favorite) => {
          const name = favorite.kind === "saved" ? favorite.workout.name : favorite.title;
          const line = favorite.kind === "saved"
            ? `Saved · ${savedLine(favorite)}`
            : `Pre-made${favorite.detail ? ` · ${favorite.detail}` : ""}`;
          return (
            <li key={favorite.id}>
              <div>
                <h3>{name}</h3>
                <p>{favorite.kind === "premade" && !favorite.available ? "This pre-made workout is no longer in the library." : line}</p>
              </div>
              <div className="library-actions">
                {favorite.kind === "saved" ? (
                  <button type="button" className="button button-primary" aria-label={`Start ${name} again`} disabled={busy} onClick={() => onStartSaved(favorite)}>
                    <Play size={18} aria-hidden="true" /> Start again
                  </button>
                ) : favorite.available ? (
                  <Link href={`/workout/run/${favorite.slug}`} className="button button-primary" aria-label={`Start ${name} again`}>
                    <Play size={18} aria-hidden="true" /> Start again
                  </Link>
                ) : null}
                <button type="button" className="workout-control" aria-label={`Remove ${name} from favorites`} disabled={busy} onClick={() => onRemove(favorite)}>
                  Remove
                </button>
              </div>
            </li>
          );
        })}
      </ul> : <p>No favorites yet. Favorite a saved workout below, or open a pre-made workout and choose Favorite.</p>}
    </section>
  );
}
