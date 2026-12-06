import { ListOrdered } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { readAccountConfig } from "@/auth/config";
import { WorkoutBuilder } from "@/components/workout-builder";
import { getExerciseSource } from "@/data/exercises";

export const metadata: Metadata = {
  title: "Build a workout",
  description: "Choose exercises and run a guest EMOM, For time, or Work/rest session.",

};

type Props = { searchParams: Promise<{ from?: string }> };

export default async function BuildWorkoutPage({ searchParams }: Props) {
  await connection();
  const fromSample = (await searchParams).from === "sample";
  const exerciseSource = getExerciseSource();
  const exercises = await exerciseSource.list();
  let accountAvailable = false;
  try { accountAvailable = !!readAccountConfig(process.env); } catch { /* Account configuration must not block guest workouts. */ }

  return (
    <div className="container interior-page workout-page">
      <header className="page-intro workout-intro">
        <div>
          <p className="eyebrow micro">Guest training / 01</p>
          <h1>Build a workout<span className="accent">.</span></h1>
          <p>{fromSample
            ? "This draft started from a ready-made session. Change targets, reorder movements, switch timer formats, then open the timer."
            : "Pick your exercises and set the order. Use EMOM, move at your own pace with For time, or set your own Work/rest intervals."}</p>
        </div>

        <div className="builder-toolbar">
          <span className="workout-mode-tag micro"><ListOrdered size={17} aria-hidden="true" /> Workout builder</span>
          <Link className="secondary-link" href="/my-workouts">My Workouts</Link>
        </div>
      </header>
      <WorkoutBuilder exercises={exercises} fixtureMode={exerciseSource.mode === "fixtures"} accountAvailable={accountAvailable} />
    </div>
  );
}
