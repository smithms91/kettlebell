import type { Workout } from "@/data/workout-types";
import type { WorkoutDraft } from "./draft.ts";
import { defaultIntervals } from "./intervals.ts";


/** Sample workout slugs that differ from published catalog slugs. */
export const sampleCatalogAliases: Readonly<Record<string, string>> = {
  "goblet-reverse-lunge": "reverse-lunge",
  // Stand-in only when goblet march itself is not published.
  "goblet-march": "walking-lunge",
};

export type SampleDraftSeed = {
  draft: WorkoutDraft;
  missing: readonly string[];
  replaced: readonly { sample: string; catalog: string }[];
};

export function catalogSlugForSample(slug: string) {
  return sampleCatalogAliases[slug] ?? slug;
}

export function cleanSampleTarget(target: string) {
  return target.replace(/^Minute\s+\d+\s*·\s*/i, "").trim();
}

export function draftFromSample(
  workout: Pick<Workout, "minutes" | "timer">,
  movements: readonly { id: number; target: string }[],
): WorkoutDraft {
  return {
    version: 4,
    mode: workout.timer.mode === "stopwatch" ? "countdown" : "emom",
    durationSeconds: Math.max(1, workout.minutes) * 60,
    intervals: workout.timer.mode === "stopwatch"
      ? { ...defaultIntervals, rounds: workout.timer.rounds }
      : defaultIntervals,
    emomPace: "reps",
    exerciseIds: movements.map(({ id }) => id),
    targets: movements.map(({ target }) => cleanSampleTarget(target)),
  };
}


export async function seedSampleDraft(
  workout: Workout,
  findBySlug: (slug: string) => Promise<{ id: number; slug: string } | undefined>,
): Promise<SampleDraftSeed> {
  const missing: string[] = [];
  const replaced: { sample: string; catalog: string }[] = [];
  const movements: { id: number; target: string }[] = [];

  for (const movement of workout.movements) {
    const alias = sampleCatalogAliases[movement.exercise.slug];
    let match = await findBySlug(movement.exercise.slug);
    if (!match && alias) {
      match = await findBySlug(alias);
      if (match) replaced.push({ sample: movement.exercise.slug, catalog: alias });
    }
    if (!match) {
      missing.push(movement.exercise.name);
      continue;
    }
    movements.push({ id: match.id, target: movement.target });
  }

  return {
    draft: draftFromSample(workout, movements),
    missing,
    replaced,
  };
}
