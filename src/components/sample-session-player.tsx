"use client";

import { WorkoutTimer, type TimerPlan } from "@/components/workout-timer";
import { sessionContext } from "@/workout/history";

type Movement = { key: string | number; name: string; target?: string };

export function SampleSessionPlayer({
  title,
  exerciseIds,
  sequence,
  backLink,
  session,
}: {
  title: string;
  exerciseIds: readonly number[];
  sequence: readonly Movement[];
  backLink: { href: string; label: string };
  session:
    | { kind: "emom"; totalMinutes: number }
    | { kind: "flexible"; rounds: number; estimatedMinutes: number };
}) {
  const plan: TimerPlan = session.kind === "emom"
    ? { mode: "emom", totalMinutes: session.totalMinutes }
    : { mode: "stopwatch", rounds: session.rounds, estimatedMinutes: session.estimatedMinutes };

  return (
    <div className="sample-player">
      <WorkoutTimer
        sequence={sequence}
        plan={plan}
        backLink={backLink}
        session={sessionContext(title, "sample", sequence, exerciseIds, plan, "reps")}
      />
    </div>
  );
}
