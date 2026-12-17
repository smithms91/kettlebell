import type { Metadata } from "next";
import { WorkoutLibrary } from "@/components/workout-library";
import { isWorkoutId } from "@/workout/saved-workout";
import "../workout/workout.css";

export const metadata: Metadata = {
  title: "My Workouts",
  description: "Save workouts, keep favorites, and start a favorite again.",
};

export default async function MyWorkoutsPage({ searchParams }: { searchParams: Promise<{ from?: string; auth?: string; edit?: string }> }) {
  const { from, auth, edit } = await searchParams;
  const editingId = isWorkoutId(edit) ? edit.toLowerCase() : undefined;
  return (
    <div className="container interior-page workout-page">
      <header className="page-intro workout-intro">
        <div>
          <p className="eyebrow micro">Personal library</p>
          <h1>My Workouts<span className="accent">.</span></h1>
          <p>Save workouts to your account, favorite the ones you repeat, and start a favorite again in one tap.</p>
        </div>
      </header>
      <WorkoutLibrary fromBuilder={from === "builder"} editingId={editingId} authNotice={auth === "failed" ? "Sign-in didn’t finish. Nothing was saved to your account."
        : auth === "sign-out-failed" ? "Sign-out didn’t finish. Please try again." : undefined} />
    </div>
  );
}
