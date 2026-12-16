"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { ExerciseSummary } from "@/data/exercise-types";
import { hasRequiredTargets, showExerciseTargets, type WorkoutDraft } from "@/workout/draft";
import { useWorkoutDraft } from "@/workout/draft-store";
import { sessionContext } from "@/workout/history";
import { intervalSchedule } from "@/workout/intervals";
import { readQuickRepeat, type QuickRepeat } from "@/workout/quick-repeat";
import { DraftNotice } from "./workout-draft-notice";
import { WorkoutTimer, type TimerPlan } from "./workout-timer";

export function CustomWorkoutPlayer({ exercises, repeatSaved = false }: {
  exercises: readonly Pick<ExerciseSummary, "id" | "name">[];
  repeatSaved?: boolean;
}) {
  const { draft: stored, storage } = useWorkoutDraft();
  const [queued, setQueued] = useState<QuickRepeat | null | undefined>(undefined);

  useEffect(() => {
    if (!repeatSaved) {
      setQueued(undefined);
      return;
    }
    setQueued(readQuickRepeat(window.sessionStorage) ?? null);
  }, [repeatSaved]);

  if (repeatSaved && queued === undefined) return <p className="draft-notice" role="status">Loading workout…</p>;
  if (repeatSaved && !queued) return (
    <section className="workout-panel player-empty" aria-labelledby="no-workout-title">
      <h2 id="no-workout-title">That workout couldn’t be started again.</h2>
      <p>Open it from Favorites and choose Start again.</p>
      <Link className="button button-primary" href="/my-workouts#favorites">Back to favorites <ArrowRight size={19} aria-hidden="true" /></Link>
    </section>
  );

  const repeat = repeatSaved ? queued : undefined;
  const draft: WorkoutDraft = repeat?.draft ?? stored;
  const sessionName = repeat?.name ?? "Custom workout";
  const backLink = repeat
    ? { href: "/my-workouts#favorites", label: "Back to favorites" }
    : { href: "/workout/build", label: "Edit workout" };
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

  if (!repeat && storage === "loading") return <DraftNotice storage={storage} />;

  return (
    <>
      {!repeat && <DraftNotice storage={storage} />}
      {!unavailable && !missingTargets && plan ? (
        <WorkoutTimer
          key={`${sessionName}:${JSON.stringify(plan)}:${draft.exerciseIds.join(",")}:${draft.targets.join("|")}:${draft.emomPace}`}
          sequence={sequence}
          plan={plan}
          backLink={backLink}
          session={sessionContext(sessionName, "custom", sequence, draft.exerciseIds, plan, draft.emomPace)}
        />
      ) : (
        <section className="workout-panel player-empty" aria-labelledby="no-workout-title">
          <h2 id="no-workout-title">{unavailable ? "Some exercises are unavailable." : missingTargets ? "Each exercise needs a number." : tooLong ? "The interval session is too long." : "There’s no workout to run yet."}</h2>
          <p>{unavailable ? "Open your draft and remove unavailable entries before starting."
            : missingTargets ? "Go back and enter a number for every exercise before starting."
              : tooLong ? "Open your draft to shorten the intervals or reduce the rounds."
                : "Choose at least one movement for an EMOM, or set up a standalone timer."}</p>
          <Link className="button button-primary" href={repeat ? "/my-workouts#favorites" : "/workout/build"}>
            {repeat ? "Back to favorites" : "Open workout builder"} <ArrowRight size={19} aria-hidden="true" />
          </Link>
        </section>
      )}
    </>
  );
}
