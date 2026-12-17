"use client";

import { Play } from "lucide-react";
import { useRef, useState } from "react";
import { WorkoutTimer, type TimerPlan } from "@/components/workout-timer";
import type { WorkoutDraft } from "@/workout/draft";
import { OpenSharedWorkout } from "./open-shared-workout";

type Movement = { key: number | string; name: string; target?: string };

export function StartSharedWorkout({
  name,
  sequence,
  plan,
  draft,
}: {
  name: string;
  sequence: readonly Movement[];
  plan: TimerPlan | undefined;
  draft?: WorkoutDraft;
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
          {plan && <button type="button" className="button button-primary" onClick={start}><Play size={18} aria-hidden="true" /> Start workout</button>}
          {draft && <OpenSharedWorkout name={name} draft={draft} />}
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
