import type { TimerPlan } from "@/components/workout-timer";
import type { WorkoutDraft } from "./draft.ts";
import type { SharedSession } from "./share.ts";
import { intervalSchedule, isIntervalSettings } from "./intervals.ts";

export function planForSavedWorkout(draft: WorkoutDraft, exerciseCount: number): TimerPlan | undefined {
  if (draft.mode === "emom") {
    return exerciseCount > 0 && draft.durationSeconds % 60 === 0
      ? { mode: "emom", totalMinutes: draft.durationSeconds / 60 }
      : undefined;
  }
  if (draft.mode === "countdown") return { mode: "countdown", totalSeconds: draft.durationSeconds };
  const schedule = intervalSchedule(draft.intervals, exerciseCount);
  return schedule ? { mode: "intervals", schedule } : undefined;
}

export function planForSharedSession(session: SharedSession, exerciseCount: number): TimerPlan | undefined {
  if (session.mode === "emom") {
    return exerciseCount > 0 && session.durationSeconds >= 60 && session.durationSeconds % 60 === 0
      ? { mode: "emom", totalMinutes: session.durationSeconds / 60 }
      : undefined;
  }
  if (session.mode === "countdown") return { mode: "countdown", totalSeconds: session.durationSeconds };
  if (session.mode === "stopwatch") return { mode: "stopwatch", rounds: session.rounds };
  const settings = { workSeconds: session.workSeconds, restSeconds: session.restSeconds, rounds: session.rounds };
  if (!isIntervalSettings(settings)) return;
  const schedule = intervalSchedule(settings, exerciseCount);
  return schedule ? { mode: "intervals", schedule } : undefined;
}
