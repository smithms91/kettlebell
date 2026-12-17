import "../../../../workout/workout.css";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock3, Dumbbell, ListOrdered } from "lucide-react";
import { loadCommunityWorkout } from "@/auth/load-community-workouts";
import { EditCommunityWorkout } from "@/components/edit-community-workout";
import { FavoriteSaved } from "@/components/favorite-saved";
import { MemberWorkoutStart } from "@/components/member-workout-start";
import { getExerciseSource } from "@/data/exercises";
import type { Exercise } from "@/data/exercise-types";
import { isPublicId, profilePath } from "@/auth/public-id";
import { communityWorkoutFacts, draftFromCommunity } from "@/workout/community-workouts";
import { isWorkoutId } from "@/workout/saved-workout";
import { planForSavedWorkout } from "@/workout/share-run";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ publicId: string; workoutId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { publicId, workoutId } = await params;
  const workout = isPublicId(publicId) && isWorkoutId(workoutId)
    ? await loadCommunityWorkout(publicId, workoutId)
    : undefined;
  return {
    title: workout?.name ?? "Workout",
    description: workout?.description || (workout?.author ? `${workout.name} by ${workout.author}.` : "A public kettlebell workout."),
  };
}

async function movementCards(ids: readonly number[], targets: readonly string[]) {
  const source = getExerciseSource();
  let listed: Awaited<ReturnType<typeof source.list>> = [];
  try {
    listed = await source.list();
  } catch { /* Cards still show a name and the media placeholders. */ }
  const byId = new Map(listed.map((exercise) => [exercise.id, exercise]));
  return Promise.all(ids.map(async (id, index) => {
    const summary = byId.get(id);
    const target = targets[index]?.trim() || undefined;
    let exercise: Exercise | undefined;
    if (summary) {
      try {
        exercise = await source.find(summary.slug);
      } catch { /* A missing cue should not hide the rest of the workout. */ }
    }
    return {
      key: id,
      name: exercise?.name ?? summary?.name ?? "Movement",
      target,
      cues: exercise?.cues,
      primaryMuscles: exercise?.primaryMuscles ?? [],
      secondaryMuscles: exercise?.secondaryMuscles ?? [],
    };
  }));
}

export default async function MemberWorkoutPage({ params }: Props) {
  const { publicId, workoutId } = await params;
  if (!isPublicId(publicId) || !isWorkoutId(workoutId)) notFound();
  const workout = await loadCommunityWorkout(publicId, workoutId.toLowerCase());
  if (!workout) notFound();
  const draft = draftFromCommunity(workout);
  const movements = await movementCards(draft.exerciseIds, draft.targets);
  const plan = planForSavedWorkout(draft, movements.length);
  const facts = communityWorkoutFacts(workout);
  const sequence = movements.map((exercise) => ({
    key: exercise.key,
    name: exercise.name,
    target: exercise.target,
  }));
  const author = workout.author ?? "Athlete";

  return (
    <div className="container interior-page detail-page">
      <Link href="/workouts" className="secondary-link back-link"><ArrowLeft size={17} aria-hidden="true" /> All workouts</Link>
      <header className="page-intro detail-intro">
        <p className="eyebrow micro">User created</p>
        <h1>{workout.name}<span className="accent">.</span></h1>
        <p>Saved by <Link href={profilePath(workout.publicId)}>{author}</Link>.</p>
        {workout.description && <p>{workout.description}</p>}
      </header>
      <dl className="detail-stats workout-facts">
        <div>
          <dt><Clock3 size={16} aria-hidden="true" /> Time</dt>
          <dd>{facts.time}</dd>
        </div>
        <div>
          <dt><Dumbbell size={16} aria-hidden="true" /> Equipment</dt>
          <dd>{facts.equipment}</dd>
        </div>
        <div>
          <dt><ListOrdered size={16} aria-hidden="true" /> Format</dt>
          <dd>{facts.format}</dd>
        </div>
      </dl>
      <MemberWorkoutStart sequence={sequence} plan={plan} favorite={<FavoriteSaved workoutId={workout.workoutId} title={workout.name} />} />

      <div className="detail-layout">
        <div className="guide-column">
          <section className="workout-guide" aria-labelledby="edit-title">
            <p className="eyebrow micro">Session guide</p>
            <h2 id="edit-title">Edit workout</h2>
            <p>Change the exercises, the order, or the reps. This replaces the workout currently open in the builder.</p>
          </section>
          <div className="guide-actions">
            <div className="sample-edit-end">
              <EditCommunityWorkout name={workout.name} draft={draft} workoutId={workout.workoutId} />
            </div>
          </div>
        </div>
        <section className="movement-column" aria-labelledby="movement-title">
          <div className="index-bar">
            <h2 className="micro" id="movement-title">Exercise order</h2>
            <span className="micro">{movements.length} movements</span>
          </div>
          <ol className="exercise-list" role="list">
            {movements.map((exercise, index) => (
              <li key={`${exercise.key}-${index}`} className="exercise-card">
                <div className="exercise-top">
                  <span className="exercise-index micro" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <h3>{exercise.name}</h3>
                    {exercise.target && <p className="exercise-target">{exercise.target}</p>}
                  </div>
                </div>
                <p>{exercise.cues || "Move with control, and stop if a joint feels sharp or pinched."}</p>
                <dl className="muscle-list">
                  <div><dt>Primary</dt><dd>{exercise.primaryMuscles.join(", ") || "Not recorded"}</dd></div>
                  <div><dt>Secondary</dt><dd>{exercise.secondaryMuscles.join(", ") || "Not recorded"}</dd></div>
                </dl>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
