import type { ExerciseBasics } from "./exercise-types";

export type WorkoutFocus = "Full body" | "Lower body" | "Conditioning" | "Core" | "Golf";

export type WorkoutMovement = {
  exercise: ExerciseBasics;
  target: string;
};

export type Workout = {
  slug: string;
  title: string;
  summary: string;
  minutes: number;
  level: "Beginner" | "Intermediate" | "Advanced";
  focus: WorkoutFocus;
  equipment: "One kettlebell";
  format: string;
  timer: { mode: "stopwatch"; rounds: number } | { mode: "emom" };
  instructions: string;
  movements: readonly WorkoutMovement[];
};

export type WorkoutSummary = Omit<Workout, "instructions" | "movements"> & {
  movementCount: number;
};
