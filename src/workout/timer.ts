export const minuteMs = 60_000;

export type TimerState =
  | { phase: "ready"; elapsedMs: 0 }
  | { phase: "running"; elapsedMs: number; startedAt: number }
  | { phase: "paused" | "ended" | "complete"; elapsedMs: number };

export type TimerAction = { type: "start" | "pause" | "resume" | "end" | "finish" | "tick"; now: number };
export const readyTimer: TimerState = { phase: "ready", elapsedMs: 0 };

// The clock has no knowledge of the workout format or which exercise is active.
// Pass Infinity (or omit) for an unbounded stopwatch that only ends on finish/end.
export function settleTimer(state: TimerState, action: TimerAction, durationMs = Number.POSITIVE_INFINITY): TimerState {
  const elapsedMs = state.phase === "running"
    ? Math.min(durationMs, state.elapsedMs + Math.max(0, action.now - state.startedAt))
    : state.elapsedMs;

  if (state.phase === "running" && Number.isFinite(durationMs) && elapsedMs >= durationMs) {
    return { phase: "complete", elapsedMs: durationMs };
  }
  if (action.type === "start" && (state.phase === "ready" || state.phase === "ended" || state.phase === "complete")) {
    return { phase: "running", elapsedMs: 0, startedAt: action.now };
  }
  if (action.type === "resume" && state.phase === "paused") {
    return { phase: "running", elapsedMs, startedAt: action.now };
  }
  if (action.type === "pause" && state.phase === "running") return { phase: "paused", elapsedMs };
  if (action.type === "end" && (state.phase === "running" || state.phase === "paused")) {
    return { phase: "ended", elapsedMs };
  }
  if (action.type === "finish" && state.phase === "running") return { phase: "complete", elapsedMs };
  return state;
}

export function elapsedAt(state: TimerState, now: number, durationMs = Number.POSITIVE_INFINITY) {
  if (state.phase !== "running") return state.elapsedMs;
  return Math.min(durationMs, state.elapsedMs + Math.max(0, now - state.startedAt));
}

// Timed navigation moves to the start of a work block. During rest the
// previous block is the one just completed, not the one before that.
export function timedNeighbors(elapsedMs: number, durationMs: number, workMs: number, restMs = 0) {
  const cycle = workMs + restMs;
  const start = Math.floor(elapsedMs / cycle) * cycle;
  const previous = elapsedMs - start >= workMs ? start : start - cycle;
  const next = start + cycle;
  return {
    previous: previous >= 0 ? previous : undefined,
    next: next < durationMs ? next : undefined,
  };
}

export function emomPosition<T>(sequence: readonly T[], elapsedMs: number, totalMinutes: number) {
  if (!sequence.length || elapsedMs >= totalMinutes * minuteMs) return null;

  const index = Math.floor(elapsedMs / minuteMs);
  return {
    minute: index + 1,
    current: sequence[index % sequence.length],
    next: index + 1 < totalMinutes ? sequence[(index + 1) % sequence.length] : undefined,
    minuteRemainingMs: minuteMs - elapsedMs % minuteMs,
  };
}

// Unbounded rounds are used for custom countdowns. A sample can specify a last step.
export function manualPosition<T>(sequence: readonly T[], step: number, rounds?: number) {
  if (!sequence.length) return null;
  const index = step % sequence.length;
  const last = rounds !== undefined && step + 1 >= rounds * sequence.length;
  return {
    index,
    current: sequence[index],
    next: last ? undefined : sequence[(index + 1) % sequence.length],
    round: Math.floor(step / sequence.length) + 1,
  };
}

export function formatRemaining(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export function formatElapsed(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}
