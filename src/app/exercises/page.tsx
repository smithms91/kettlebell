import { LibraryBig } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { ExerciseGrid } from "@/components/exercise-grid";
import { getExerciseSource } from "@/data/exercises";

export const metadata: Metadata = {
  title: "Exercises",
  description: "Search and filter kettlebell exercises.",
};

export default async function ExercisesPage() {
  // Render the live URL's filters on the initial request as well as after client edits.
  await connection();
  const exerciseSource = getExerciseSource();
  const exercises = await exerciseSource.list();
  const preview = exerciseSource.mode === "fixtures";

  return (
    <div className="container interior-page catalog-page">
      <header className="page-intro catalog-intro">
        <div>
          <p className="eyebrow micro">The movement library</p>
          <h1>Exercises<span className="accent">.</span></h1>
          <p className="catalog-lead">{preview
            ? "Browse the exercise review list by name, muscle group, or training goal. Entries are candidates, not a launch-approved catalog."
            : "Browse published exercises by name, muscle group, or training goal."}</p>
        </div>
        <div className="catalog-edition micro"><LibraryBig size={18} aria-hidden="true" /> {preview ? "Catalog preview" : "Published catalog"}</div>
      </header>
      <ExerciseGrid exercises={exercises} />
    </div>
  );
}
