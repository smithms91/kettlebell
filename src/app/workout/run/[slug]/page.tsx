import { ArrowLeft, Timer } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { EditSampleWorkout } from "@/components/edit-sample-workout";
import { SampleSessionPlayer } from "@/components/sample-session-player";
import { isCatalogUnavailable } from "@/data/catalog-source-config";
import { getExerciseSource } from "@/data/exercises";
import { getWorkout, listWorkouts } from "@/data/workouts";
import { modeLabels } from "@/workout/mode-labels";
import { draftFromSample, seedSampleDraft } from "@/workout/sample-draft";


type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return (await listWorkouts()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const workout = await getWorkout((await params).slug);
  return { title: workout ? `${workout.title} timer` : "Workout not found" };
}

export default async function SampleRunPage({ params }: Props) {
  // Keep sample timers offline-capable at build time; resolve edit seeds on request.
  await connection();
  const workout = await getWorkout((await params).slug);
  if (!workout) notFound();

  const href = `/workouts/${workout.slug}`;
  const sequence = workout.movements.map(({ exercise, target }) => ({
    key: exercise.slug,
    name: exercise.name,
    target,
  }));
  const session = workout.timer.mode === "stopwatch"
    ? { kind: "flexible" as const, rounds: workout.timer.rounds, estimatedMinutes: workout.minutes }
    : { kind: "emom" as const, totalMinutes: workout.minutes };
  let seed;
  try {
    seed = await seedSampleDraft(workout, (slug) => getExerciseSource().find(slug));
  } catch (error) {
    if (!isCatalogUnavailable(error)) throw error;
    seed = {
      draft: draftFromSample(workout, []),
      missing: workout.movements.map(({ exercise }) => exercise.name),
      replaced: [],
    };
  }

  return (
    <div className="container interior-page workout-page player-page">
      <Link href={href} className="secondary-link back-link"><ArrowLeft size={17} aria-hidden="true" /> Workout details</Link>
      <header className="page-intro workout-intro">
        <div>
          <p className="eyebrow micro">Ready-made workout</p>
          <h1>{workout.title}<span className="accent">.</span></h1>
          <p>{workout.instructions}</p>
        </div>
        <span className="workout-mode-tag micro"><Timer size={18} aria-hidden="true" /> {
          session.kind === "flexible" ? `${modeLabels.forTime} · ${workout.format}` : workout.format
        }</span>
      </header>
      <SampleSessionPlayer
        title={workout.title}
        exerciseIds={seed.draft.exerciseIds}
        sequence={sequence}
        backLink={{ href, label: "Back to details" }}
        session={session}
      >
        <div className="player-edit-row">
          <EditSampleWorkout draft={seed.draft} missing={seed.missing} workoutTitle={workout.title} />
        </div>
      </SampleSessionPlayer>
    </div>
  );
}

