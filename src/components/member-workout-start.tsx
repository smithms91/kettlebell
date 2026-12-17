"use client";

import { Play } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { WorkoutTimer, type TimerPlan } from "@/components/workout-timer";

type Movement = { key: number | string; name: string; target?: string };

export function MemberWorkoutStart({
  sequence,
  plan,
  favorite,
}: {
  sequence: readonly Movement[];
  plan: TimerPlan | undefined;
  favorite: ReactNode;
}) {
  const [started, setStarted] = useState(false);
  const timer = useRef<HTMLDivElement>(null);

  function start() {
    setStarted(true);
    requestAnimationFrame(() => timer.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  return (
    <>
      <div className="sample-start">
        <div className="sample-start-actions">
          {plan && (
            <button type="button" className="button button-primary" onClick={start}>
              <Play size={18} aria-hidden="true" /> Start workout
            </button>
          )}
          {favorite}
        </div>
      </div>
      {started && plan && (
        <div ref={timer} className="share-player">
          <WorkoutTimer sequence={sequence} plan={plan} backLink={{ href: "#movement-title", label: "Exercise guide" }} />
        </div>
      )}
    </>
  );
}
