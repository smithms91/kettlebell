import type { Metadata } from "next";
import { WorkoutLibrary } from "@/components/workout-library";
import "../workout/workout.css";

export const metadata: Metadata = {
  title: "My Workouts",
  description: "Save and reopen your private kettlebell workouts.",
};

export default async function MyWorkoutsPage({ searchParams }: { searchParams: Promise<{ from?: string; auth?: string }> }) {
  const { from, auth } = await searchParams;
  return (
    <div className="container interior-page workout-page">
      <header className="page-intro workout-intro">
        <div>
          <p className="eyebrow micro">Personal library</p>
          <h1>My Workouts<span className="accent">.</span></h1>
          <p>Save workouts to your account and open them again whenever you’re signed in.</p>
        </div>
      </header>
      <WorkoutLibrary fromBuilder={from === "builder"} authNotice={auth === "failed" ? "Sign-in didn’t finish. Nothing was saved to your account."
        : auth === "sign-out-failed" ? "Sign-out didn’t finish. Please try again." : undefined} />
    </div>
  );
}
