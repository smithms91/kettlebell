export const maxIntervalSeconds = 600;
export const maxIntervalRounds = 100;
export const maxIntervalSessionMinutes = 120;
export const intervalPresets = [
  { workSeconds: 30, restSeconds: 60 },
  { workSeconds: 40, restSeconds: 20 },
] as const;

export type IntervalSettings = {
  workSeconds: number;
  restSeconds: number;
  rounds: number;
};

export const defaultIntervals: IntervalSettings = { ...intervalPresets[0], rounds: 3 };

export function isIntervalSettings(value: unknown): value is IntervalSettings {
  if (typeof value !== "object" || value === null) return false;
  const { workSeconds, restSeconds, rounds } = value as Partial<IntervalSettings>;
  return wholeBetween(workSeconds, 1, maxIntervalSeconds)
    && wholeBetween(restSeconds, 0, maxIntervalSeconds)
    && wholeBetween(rounds, 1, maxIntervalRounds);
}

function wholeBetween(value: unknown, min: number, max: number) {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

export function parseIntervalSettings(input: Record<keyof IntervalSettings, string>): IntervalSettings | undefined {
  if (!Object.values(input).every((text) => /^\d+$/.test(text))) return undefined;
  const settings = { workSeconds: Number(input.workSeconds), restSeconds: Number(input.restSeconds), rounds: Number(input.rounds) };
  return isIntervalSettings(settings) ? settings : undefined;
}

export type IntervalSchedule = NonNullable<ReturnType<typeof intervalSchedule>>;

export function intervalSchedule(settings: IntervalSettings, exerciseCount: number) {
  if (!isIntervalSettings(settings) || !Number.isSafeInteger(exerciseCount) || exerciseCount < 0) return undefined;
  const perRound = Math.max(1, exerciseCount);
  const steps = settings.rounds * perRound;
  const workMs = settings.workSeconds * 1000;
  const restMs = settings.restSeconds * 1000;
  // There is no rest after the final work interval.
  const durationMs = steps * (workMs + restMs) - restMs;
  if (durationMs > maxIntervalSessionMinutes * 60_000) return undefined;
  return { rounds: settings.rounds, perRound, steps, workMs, restMs, durationMs };
}

// Compute positions directly from active elapsed time so a delayed render can skip any number of phases.
export function intervalPosition(schedule: IntervalSchedule, elapsedMs: number) {
  if (elapsedMs >= schedule.durationMs) return null;
  const cycleMs = schedule.workMs + schedule.restMs;
  const step = Math.floor(elapsedMs / cycleMs);
  const offsetMs = elapsedMs % cycleMs;
  const resting = offsetMs >= schedule.workMs;
  const hasNext = step + 1 < schedule.steps;
  return {
    phase: resting ? "rest" as const : "work" as const,
    interval: step + 1,
    round: Math.floor(step / schedule.perRound) + 1,
    exerciseIndex: step % schedule.perRound,
    nextExerciseIndex: hasNext ? (step + 1) % schedule.perRound : undefined,
    nextPhase: !hasNext ? "complete" as const : !resting && schedule.restMs ? "rest" as const : "work" as const,
    phaseDurationMs: resting ? schedule.restMs : schedule.workMs,
    phaseRemainingMs: (resting ? cycleMs : schedule.workMs) - offsetMs,
  };
}
