import type { Metadata } from "next";
import { connection } from "next/server";
import { loadCommunityWorkouts } from "@/auth/load-community-workouts";
import { WorkoutBrowser } from "@/components/workout-browser";
import { getExerciseSource } from "@/data/exercises";
import { memberHit, premadeHit, type WorkoutHit } from "@/data/workout-filters";
import { listWorkoutRecords } from "@/data/workouts";
import "../exercises/catalog.css";

export const metadata: Metadata = {
  title: "Workouts",
  description: "Search pre-made kettlebell workouts and public workouts people have shared. Filter by focus, goal, or sport.",
};

export default async function WorkoutsPage() {
  await connection();
  const premade = (await listWorkoutRecords()).map(premadeHit);
  const members: WorkoutHit[] = [];
  try {
    const [community, exercises] = await Promise.all([
      loadCommunityWorkouts(),
      getExerciseSource().list(),
    ]);
    const catalog = new Map(exercises.map((exercise) => [exercise.id, exercise]));
    for (const workout of community) members.push(memberHit(workout, catalog));
  } catch {
    // Pre-made workouts still search and filter when member workouts cannot load.
  }

  return (
    <div className="container interior-page catalog-page">
      <header className="page-intro catalog-intro">
        <div>
          <p className="eyebrow micro">The training library</p>
          <h1>Workouts<span className="accent">.</span></h1>
          <p className="catalog-lead">
            Search by name or by what you want to train, such as legs, core, or golf.
            Pre-made workouts are here, and so are public workouts people have chosen to share.
          </p>
        </div>
      </header>
      <WorkoutBrowser workouts={[...premade, ...members]} />
    </div>
  );
}
