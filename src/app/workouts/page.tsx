import type { Metadata } from "next";
import { WorkoutCard } from "@/components/workout-card";
import { listWorkouts } from "@/data/workouts";

export const metadata: Metadata = {
  title: "Workouts",
  description: "Browse sample kettlebell workouts for strength and conditioning.",
};

export default async function WorkoutsPage() {
  const workouts = await listWorkouts();

  return (
    <div className="container interior-page">
      <header className="page-intro">
        <p className="eyebrow micro">The training library</p>
        <h1>Workouts<span className="accent">.</span></h1>
        <p>Find a session that fits your time, experience, and training focus. Every workout here uses one kettlebell.</p>
      </header>
      <section aria-labelledby="sample-title">
        <div className="index-bar">
          <h2 className="micro" id="sample-title">Pre-made workouts</h2>
          <span className="micro">{workouts.length} {workouts.length === 1 ? "workout" : "workouts"}</span>
        </div>
        {workouts.length > 0 ? (
          <div className="workout-grid">
            {workouts.map((workout, index) => <WorkoutCard key={workout.slug} workout={workout} index={index} />)}
          </div>
        ) : <p>No sample workouts yet.</p>}
      </section>
    </div>
  );
}
