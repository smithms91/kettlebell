import "../../../../workout/workout.css";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { loadCommunityWorkout } from "@/auth/load-community-workouts";
import { StartSharedWorkout } from "@/components/start-shared-workout";
import { getExerciseSource } from "@/data/exercises";
import { isPublicId, profilePath } from "@/auth/public-id";
import { draftFromCommunity } from "@/workout/community-workouts";
import { isWorkoutId } from "@/workout/saved-workout";
import { planForSavedWorkout } from "@/workout/share-run";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ publicId: string; workoutId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { publicId, workoutId } = await params;
  const workout = isPublicId(publicId) && isWorkoutId(workoutId)
    ? await loadCommunityWorkout(publicId, workoutId)
    : undefined;
  return { title: workout?.name ?? "Workout", description: "A kettlebell workout saved by a member." };
}

export default async function MemberWorkoutPage({ params }: Props) {
  const { publicId, workoutId } = await params;
  if (!isPublicId(publicId) || !isWorkoutId(workoutId)) notFound();
  const workout = await loadCommunityWorkout(publicId, workoutId.toLowerCase());
  if (!workout) notFound();
  const draft = draftFromCommunity(workout);
  const plan = planForSavedWorkout(draft, draft.exerciseIds.length);
  let names = new Map<number, string>();
  try {
    const exercises = await getExerciseSource().list();
    names = new Map(exercises.map((exercise) => [exercise.id, exercise.name]));
  } catch { /* The list still shows a target when the catalog is down. */ }
  const sequence = draft.exerciseIds.map((id, index) => ({
    key: id,
    name: names.get(id) ?? "Movement",
    target: draft.targets[index]?.trim() || undefined,
  }));
  const author = workout.author ?? "A member";

  return (
    <div className="container interior-page">
      <Link href="/workouts" className="secondary-link back-link"><ArrowLeft size={17} aria-hidden="true" /> All workouts</Link>
      <header className="page-intro">
        <p className="eyebrow micro">User created</p>
        <h1>{workout.name}<span className="accent">.</span></h1>
        <p>Saved by <Link href={profilePath(workout.publicId)}>{author}</Link>.</p>
      </header>
      <StartSharedWorkout name={workout.name} sequence={sequence} plan={plan} draft={draft}>
        <section aria-labelledby="member-movements">
          <h2 id="member-movements">Exercises</h2>
          <ol className="run-order-list" role="list">
            {sequence.map((exercise, index) => (
              <li key={`${exercise.key}-${index}`}>
                <span className="order-index micro" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <div><span>{exercise.name}</span>{exercise.target && <p className="timer-target">{exercise.target}</p>}</div>
              </li>
            ))}
          </ol>
        </section>
      </StartSharedWorkout>
    </div>
  );
}
