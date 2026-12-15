"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ExerciseSummary } from "@/data/exercise-types";
import { hasRequiredTargets, showExerciseTargets } from "@/workout/draft";
import { useWorkoutDraft } from "@/workout/draft-store";
import { sessionContext } from "@/workout/history";
import { intervalSchedule } from "@/workout/intervals";
import { DraftNotice } from "./workout-draft-notice";
import { WorkoutTimer, type TimerPlan } from "./workout-timer";

export function CustomWorkoutPlayer({ exercises }: { exercises: readonly Pick<ExerciseSummary, "id" | "name">[] }) {
  const { draft, storage } = useWorkoutDraft();
  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const showTargets = showExerciseTargets(draft);
  const sequence = draft.exerciseIds.flatMap((id, index) => {
    const exercise = byId.get(id);
    if (!exercise) return [];
    const target = showTargets ? draft.targets[index]?.trim() : undefined;
    return [{ key: exercise.id, name: exercise.name, target: target || undefined }];
  });
  const unavailable = sequence.length !== draft.exerciseIds.length;
  const missingTargets = !hasRequiredTargets(draft);
  const schedule = draft.mode === "intervals" ? intervalSchedule(draft.intervals, sequence.length) : undefined;
  const plan: TimerPlan | undefined = draft.mode === "emom"
    ? sequence.length > 0 ? { mode: "emom", totalMinutes: draft.durationSeconds / 60 } : undefined
    : draft.mode === "countdown" ? { mode: "countdown", totalSeconds: draft.durationSeconds }
      : schedule ? { mode: "intervals", schedule } : undefined;
  const tooLong = draft.mode === "intervals" && !schedule;

  if (storage === "loading") return <DraftNotice storage={storage} />;

  return (
    <>
      <DraftNotice storage={storage} />
      {!unavailable && !missingTargets && plan ? (
        <WorkoutTimer
          key={`${JSON.stringify(plan)}:${draft.exerciseIds.join(",")}:${draft.targets.join("|")}:${draft.emomPace}`}
          sequence={sequence}
          plan={plan}
          backLink={{ href: "/workout/build", label: "Edit workout" }}
          session={sessionContext("Custom workout", "custom", sequence, draft.exerciseIds, plan, draft.emomPace)}
        />
      ) : (
        <section className="workout-panel player-empty" aria-labelledby="no-workout-title">
          <h2 id="no-workout-title">{unavailable ? "Some exercises are unavailable." : missingTargets ? "Each exercise needs a number." : tooLong ? "The interval session is too long." : "There’s no workout to run yet."}</h2>
          <p>{unavailable ? "Open your draft and remove unavailable entries before starting."
            : missingTargets ? "Go back and enter a number for every exercise before starting."
              : tooLong ? "Open your draft to shorten the intervals or reduce the rounds."
                : "Choose at least one movement for an EMOM, or set up a standalone timer."}</p>
          <Link className="button button-primary" href="/workout/build">Open workout builder <ArrowRight size={19} aria-hidden="true" /></Link>
        </section>
      )}
    </>
  );
}
