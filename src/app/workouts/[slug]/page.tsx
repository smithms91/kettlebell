import { ArrowLeft, ArrowRight, Clock3, Dumbbell, ListOrdered, Play } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { EditSampleWorkout } from "@/components/edit-sample-workout";
import { FavoritePremade } from "@/components/favorite-premade";
import { ExerciseMedia } from "@/components/exercise-media";
import { isCatalogUnavailable } from "@/data/catalog-source-config";
import { getExerciseSource } from "@/data/exercises";
import { getWorkout, listWorkouts } from "@/data/workouts";
import { draftFromSample, seedSampleDraft } from "@/workout/sample-draft";


type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return (await listWorkouts()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const workout = await getWorkout((await params).slug);
  return workout ? { title: workout.title, description: workout.summary } : { title: "Workout not found" };
}

export default async function WorkoutPage({ params }: Props) {
  await connection();
  const workout = await getWorkout((await params).slug);
  if (!workout) notFound();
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
    <div className="container interior-page detail-page">
      <Link href="/workouts" className="secondary-link back-link"><ArrowLeft size={17} aria-hidden="true" /> All workouts</Link>
      <header className="page-intro detail-intro">
        <p className="eyebrow micro">{workout.focus} <span aria-hidden="true">/</span> {workout.level}</p>
        <h1>{workout.title}<span className="accent">.</span></h1>
        <p>{workout.summary}</p>
      </header>
      <dl className="detail-stats workout-facts">
        <div>
          <dt><Clock3 size={16} aria-hidden="true" /> Time</dt>
          <dd>{workout.timer.mode === "emom" ? `${workout.minutes} min` : `About ${workout.minutes} min`}</dd>
        </div>
        <div>
          <dt><Dumbbell size={16} aria-hidden="true" /> Equipment</dt>
          <dd>{workout.equipment}</dd>
        </div>
        <div>
          <dt><ListOrdered size={16} aria-hidden="true" /> Format</dt>
          <dd>{workout.format}</dd>
        </div>
      </dl>
      <div className="sample-start">
        <div className="sample-start-actions">
          <Link href={`/workout/run/${workout.slug}`} className="button button-primary"><Play size={18} aria-hidden="true" /> Start workout</Link>
          <FavoritePremade slug={workout.slug} title={workout.title} />
        </div>
      </div>

      <div className="detail-layout">
        <div className="guide-column">
          <section className="workout-guide" aria-labelledby="guide-title">
            <p className="eyebrow micro">Session guide</p>
            <h2 id="guide-title">How to train</h2>
            <p>{workout.instructions}</p>
          </section>
          <div className="guide-actions">
            <div className="sample-edit-end">
              <EditSampleWorkout draft={seed.draft} missing={seed.missing} workoutTitle={workout.title} />
            </div>
            <Link className="secondary-link detail-end" href="/workouts">Browse more workouts <ArrowRight size={18} aria-hidden="true" /></Link>
          </div>
        </div>
        <section className="movement-column" aria-labelledby="movement-title">
          <div className="index-bar">
            <h2 className="micro" id="movement-title">Exercise order</h2>
            <span className="micro">{workout.movements.length} movements</span>
          </div>
          <ol className="exercise-list" role="list">
            {workout.movements.map(({ exercise, target }, index) => (
              <li key={exercise.slug} className="exercise-card">
                <div className="exercise-top">
                  <span className="exercise-index micro" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <h3>{exercise.name}</h3>
                    <p className="exercise-target">{target}</p>
                  </div>
                </div>
                <p>{exercise.cues}</p>
                <dl className="muscle-list">
                  <div><dt>Primary</dt><dd>{exercise.primaryMuscles.join(", ")}</dd></div>
                  <div><dt>Secondary</dt><dd>{exercise.secondaryMuscles.join(", ")}</dd></div>
                </dl>
                <ExerciseMedia />
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
