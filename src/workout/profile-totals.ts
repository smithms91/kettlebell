import type { SessionMode } from "./history.ts";

const maxReps = 1_000_000;
const maxVolume = 10_000_000;
const kgToLb = 2.2046226218;

export type SessionTally = { totalReps: number; volumeLb: number | null };

function occurrences(mode: SessionMode, durationSeconds: number, rounds: number, count: number, index: number) {
  if (count < 1) return 0;
  if (mode === "emom") {
    const minutes = durationSeconds / 60;
    if (index >= minutes) return 0;
    return Math.floor((minutes - 1 - index) / count) + 1;
  }
  if (mode === "stopwatch" || mode === "intervals") return rounds;
  return 1;
}

function prescription(target: string) {
  const perSide = /per\s+side/i.test(target);
  const weight = target.match(/(\d+(?:\.\d+)?)\s*(lb|lbs|pounds?|kg|kilos?|kilograms?)\b/i);
  const rest = (weight ? target.replace(weight[0], " ") : target).replace(/\bminute\s+\d+\b/ig, " ");
  const reps = rest.match(/(\d+)\s*reps?\b/i);
  const timed = /\b(?:sec|secs|seconds?|min|mins|minutes?)\b/i.test(rest);
  const chosen = reps ?? (timed ? null : rest.match(/(\d+)/));
  const count = chosen ? Number(chosen[1]) * (perSide ? 2 : 1) : 0;
  if (!weight) return { reps: count, pounds: null as number | null };
  const amount = Number(weight[1]);
  const pounds = weight[2].toLowerCase().startsWith("k") ? amount * kgToLb : amount;
  return { reps: count, pounds };
}

/** Reps and pound-volume for one logged session. Volume is omitted when nothing was weighted. */
export function tallySession(session: {
  mode: SessionMode;
  durationSeconds: number;
  rounds: number;
  targets: readonly string[];
}): SessionTally {
  let reps = 0;
  let volume = 0;
  let weighted = false;
  session.targets.forEach((target, index) => {
    const parsed = prescription(target);
    const times = occurrences(session.mode, session.durationSeconds, session.rounds, session.targets.length, index);
    reps += parsed.reps * times;
    if (parsed.pounds !== null) {
      weighted = true;
      volume += parsed.reps * times * parsed.pounds;
    }
  });
  return {
    totalReps: Math.min(maxReps, Math.max(0, Math.round(reps))),
    volumeLb: weighted ? Math.min(maxVolume, Math.max(0, Math.round(volume))) : null,
  };
}

export function formatProfileDuration(seconds: number) {
  const total = Math.max(0, Math.round(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remain = total % 60;
  if (hours) return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
  if (minutes) return remain ? `${minutes}m ${remain}s` : `${minutes}m`;
  return `${remain}s`;
}
