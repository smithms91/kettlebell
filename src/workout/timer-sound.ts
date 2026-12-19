export type TimerCue = "work" | "rest" | "round";

export type CueWatch = {
  running: boolean;
  finished: boolean;
  kind: "intervals" | "emom" | "stopwatch" | "countdown";
  phase: "work" | "rest";
  round: number;
  slot: number;
};

const soundKey = "iron-intent.timer-sound";

export function readTimerSound() {
  try {
    return localStorage.getItem(soundKey) === "on";
  } catch {
    return false;
  }
}

export function writeTimerSound(on: boolean) {
  try {
    localStorage.setItem(soundKey, on ? "on" : "off");
  } catch {
    // The timer still works when storage is blocked.
  }
}

/** A cue for a phase change. Pausing, resuming, and browsing a checklist stay quiet. */
export function nextCue(previous: CueWatch | null, current: CueWatch): TimerCue | null {
  if (current.finished) return previous?.running ? "round" : null;
  if (!current.running) return null;
  const samePlace = previous
    && previous.kind === current.kind
    && previous.phase === current.phase
    && previous.round === current.round
    && previous.slot === current.slot;
  if (samePlace) return null;
  if (current.kind === "intervals" && current.phase === "rest") return "rest";
  if (previous?.running && current.round > previous.round) return "round";
  if (current.kind === "stopwatch") return previous?.running ? null : "work";
  return "work";
}

const cueTones: Record<TimerCue, number[]> = {
  work: [740],
  rest: [392],
  round: [523, 784],
};

/** Peak oscillator gain for every timer cue. */
export const cuePeakGain = 0.7;

export function playTimerCue(cue: TimerCue) {
  if (typeof window === "undefined") return;
  const Context = window.AudioContext;
  if (!Context) return;
  try {
    const audio = sharedAudio(Context);
    if (audio.state === "suspended") void audio.resume();
    const now = audio.currentTime;
    cueTones[cue].forEach((frequency, index) => {
      const start = now + index * 0.14;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(cuePeakGain, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.18);
    });
  } catch {
    // A missing audio device should not stop the timer.
  }
}

let audioContext: AudioContext | undefined;

function sharedAudio(Context: typeof AudioContext) {
  audioContext ??= new Context();
  return audioContext;
}
