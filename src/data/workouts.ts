import { sampleWorkouts } from "./sample-workouts";
import type { Workout, WorkoutSummary } from "./workout-types";

// Keep data access in one place so routes don't depend on the fixture format.
const records: readonly Workout[] = sampleWorkouts;
const summaries: readonly WorkoutSummary[] = records.map(({ instructions: _instructions, movements, ...workout }) => ({
  ...workout,
  movementCount: movements.length,
}));

export async function listWorkouts(): Promise<readonly WorkoutSummary[]> {
  return summaries;
}

export async function listWorkoutRecords(): Promise<readonly Workout[]> {
  return records;
}

export async function getWorkout(slug: string): Promise<Workout | undefined> {
  return records.find((workout) => workout.slug === slug);
}
