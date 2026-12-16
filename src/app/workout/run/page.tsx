import { Timer } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { CustomWorkoutPlayer } from "@/components/custom-workout-player";
import { getExerciseSource } from "@/data/exercises";

export const metadata: Metadata = {
  title: "Workout timer",
  description: "Run your guest kettlebell workout with EMOM, For time, or Work/rest.",

};

export default async function RunWorkoutPage({ searchParams }: { searchParams: Promise<{ repeat?: string }> }) {
  await connection();
  const { repeat } = await searchParams;
  const exercises = (await getExerciseSource().list()).map(({ id, name }) => ({ id, name }));
  const repeating = repeat === "saved";

  return (
    <div className="container interior-page workout-page player-page">
      <header className="page-intro workout-intro">
        <div>
          <p className="eyebrow micro">{repeating ? "Favorite" : "Guest training / 02"}</p>
          <h1>Workout timer<span className="accent">.</span></h1>
          <p>Your clock won’t start until you’re ready.</p>
        </div>
        <span className="workout-mode-tag micro"><Timer size={18} aria-hidden="true" /> {repeating ? "Start again" : "Custom session"}</span>
      </header>
      <CustomWorkoutPlayer exercises={exercises} repeatSaved={repeating} />
    </div>
  );
}
