import type { Metadata } from "next";
import { WorkoutHistory } from "@/components/workout-history";
import "../workout/workout.css";

export const metadata: Metadata = {
  title: "History",
  description: "Private log of kettlebell sessions you finished or ended.",
};

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ auth?: string }> }) {
  const { auth } = await searchParams;
  return (
    <div className="container interior-page workout-page">
      <header className="page-intro workout-intro">
        <div>
          <p className="eyebrow micro">Your training</p>
          <h1>History<span className="accent">.</span></h1>
          <p>Sessions you finish or end are kept on your account. They stay private.</p>
        </div>
      </header>
      <WorkoutHistory authNotice={auth === "failed" ? "Sign-in didn’t finish. Nothing was added to your history." : undefined} />
    </div>
  );
}
