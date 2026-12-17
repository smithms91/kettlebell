"use client";

import { ArrowLeft, ArrowRight, Check, Clock3, Maximize, Pause, Play, RotateCcw, Square, Timer, Volume2, VolumeOff, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { intervalPosition, type IntervalSchedule } from "@/workout/intervals";
import { modeLabels } from "@/workout/mode-labels";
import { cleanSampleTarget } from "@/workout/sample-draft";
import {
  elapsedAt, emomPosition, formatElapsed, formatRemaining, manualPosition, minuteMs, readyTimer, settleTimer,
  timedNeighbors, type TimerAction,
} from "@/workout/timer";
import { requestSignIn, signedInEvent } from "@/components/sign-in-modal";
import {
  parseSessionLog, pendingSessionStorageKey, readPendingSession, resumeSessionParam, type SessionContext, type SessionLog,
} from "@/workout/history";
import { nextCue, playTimerCue, readTimerSound, writeTimerSound, type CueWatch } from "@/workout/timer-sound";
import { MovementLoop } from "./movement-loop";

type Movement = { key: string | number; name: string; target?: string };
export type TimerPlan =
  | { mode: "emom"; totalMinutes: number }
  | { mode: "countdown"; totalSeconds: number; rounds?: number }
  | { mode: "stopwatch"; rounds: number; estimatedMinutes?: number }
  | { mode: "intervals"; schedule: IntervalSchedule };

export function WorkoutTimer({ sequence, plan, backLink, session }: {
  sequence: readonly Movement[];
  plan: TimerPlan;
  backLink: { href: string; label: string };
  session?: SessionContext;
}) {
  const [{ clock, now }, setClock] = useState({ clock: readyTimer, now: 0 });
  const [manualStep, setManualStep] = useState(0);
  const [focused, setFocused] = useState(false);
  // Seeking changes the schedule, never the time actually spent training.
  const [scheduleOffset, setScheduleOffset] = useState(0);
  // Browsing a stopwatch checklist never marks the round complete.
  const [checklistIndex, setChecklistIndex] = useState(0);
  const emom = plan.mode === "emom";
  const workRest = plan.mode === "intervals";
  const stopwatch = plan.mode === "stopwatch";
  const countdown = plan.mode === "countdown";
  const durationMs = emom ? plan.totalMinutes * minuteMs
    : workRest ? plan.schedule.durationMs
      : stopwatch ? Number.POSITIVE_INFINITY
        : plan.totalSeconds * 1000;
  const deadline = durationMs - scheduleOffset;
  const primary = useRef<HTMLButtonElement>(null);
  const sessionRef = useRef(session);
  const elapsedRef = useRef(0);
  const historyClient = useRef<string | undefined>(undefined);
  const pendingLog = useRef<SessionLog | undefined>(undefined);
  const resumedLog = useRef<SessionLog | null>(null);
  const sawComplete = useRef(false);
  const [historyNote, setHistoryNote] = useState<"hidden" | "saving" | "saved" | "sign-in" | "unavailable">("hidden");
  const [sound, setSound] = useState(false);
  const heard = useRef<CueWatch | null>(null);
  sessionRef.current = session;

  const send = useCallback((type: TimerAction["type"]) => {
    const time = performance.now();
    setClock(({ clock }) => ({ clock: settleTimer(clock, { type, now: time }, deadline), now: time }));
  }, [deadline]);

  const running = clock.phase === "running";
  useEffect(() => {
    if (!running) return;
    const reconcile = () => send("tick");
    const interval = window.setInterval(reconcile, 200);
    document.addEventListener("visibilitychange", reconcile);
    window.addEventListener("focus", reconcile);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", reconcile);
      window.removeEventListener("focus", reconcile);
    };
  }, [running, send]);

  const paused = clock.phase === "paused";
  const active = running || paused;
  const actualMs = elapsedAt(clock, now, deadline);
  const elapsedMs = actualMs + scheduleOffset;
  elapsedRef.current = elapsedMs;
  const countdownRounds = countdown ? plan.rounds : undefined;
  const stopwatchRounds = stopwatch ? plan.rounds : undefined;
  const timed = emom ? emomPosition(sequence, elapsedMs, plan.totalMinutes) : null;
  const manual = countdown ? manualPosition(sequence, manualStep, countdownRounds) : null;
  const roundIndex = stopwatch
    ? Math.min(manualStep, Math.max(plan.rounds - 1, 0))
    : 0;
  const stopwatchRound = stopwatch ? roundIndex + 1 : undefined;
  const stopwatchHasNext = stopwatch && stopwatchRounds !== undefined && roundIndex + 1 < stopwatchRounds;
  const position = timed ?? manual;
  const interval = workRest ? intervalPosition(plan.schedule, elapsedMs) : null;
  const intervalExercise = interval ? sequence[interval.exerciseIndex] : undefined;
  const upcoming = interval?.nextExerciseIndex === undefined ? undefined : sequence[interval.nextExerciseIndex];
  const intervalPhase = interval?.phase === "rest" ? "Rest" : "Work";
  const intervalNext = interval?.nextPhase === "complete" ? "Finish the session"
    : interval?.nextPhase === "rest" ? upcoming ? `Rest, then ${upcoming.name}` : "Rest"
      : upcoming?.name ?? "Work";
  const finished = clock.phase === "complete";
  const ended = clock.phase === "ended";

  useLayoutEffect(() => {
    const params = new URLSearchParams(window.location.search);
    let raw: string | null = null;
    try {
      raw = sessionStorage.getItem(pendingSessionStorageKey);
      if (params.get(resumeSessionParam) !== "1") sessionStorage.removeItem(pendingSessionStorageKey);
    } catch {
      raw = null;
    }
    if (params.get(resumeSessionParam) !== "1") return;
    const log = readPendingSession(raw);
    if (!log) return;
    resumedLog.current = log;
    pendingLog.current = log;
    historyClient.current = log.clientId;
    setClock({
      clock: { phase: log.outcome === "completed" ? "complete" : "ended", elapsedMs: log.elapsedSeconds * 1000 },
      now: performance.now(),
    });
  }, []);

  const saveLog = useCallback((body: SessionLog) => {
    let cancelled = false;
    setHistoryNote("saving");
    fetch("/api/workout-history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then(async (response) => {
      if (cancelled) return;
      if (response.status === 401) {
        pendingLog.current = body;
        try { sessionStorage.setItem(pendingSessionStorageKey, JSON.stringify(body)); } catch { /* keep the in-memory log */ }
        setHistoryNote("sign-in");
        return;
      }
      if (response.ok) {
        pendingLog.current = undefined;
        try { sessionStorage.removeItem(pendingSessionStorageKey); } catch { /* already saved */ }
        const params = new URLSearchParams(window.location.search);
        if (params.get(resumeSessionParam) === "1") {
          params.delete(resumeSessionParam);
          const search = params.toString();
          window.history.replaceState(null, "", `${window.location.pathname}${search ? `?${search}` : ""}${window.location.hash}`);
        }
        setHistoryNote("saved");
        return;
      }
      const payload = await response.json().catch(() => undefined);
      setHistoryNote(response.status === 503 && payload?.enabled === false ? "hidden" : "unavailable");
    }).catch(() => { if (!cancelled) setHistoryNote("unavailable"); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!finished && !ended) {
      if (sawComplete.current) {
        pendingLog.current = undefined;
        historyClient.current = undefined;
        try { sessionStorage.removeItem(pendingSessionStorageKey); } catch { /* session left the page state */ }
        setHistoryNote("hidden");
      }
      return;
    }
    sawComplete.current = true;
    const restored = resumedLog.current;
    resumedLog.current = null;
    const current = sessionRef.current;
    if (!restored && !current) return;
    historyClient.current ??= restored?.clientId ?? crypto.randomUUID();
    const elapsedSeconds = restored?.elapsedSeconds
      ?? Math.min(86_400, Math.max(0, Math.round(elapsedRef.current / 1000)));
    const body = restored ?? parseSessionLog({
      ...current,
      clientId: historyClient.current,
      outcome: finished ? "completed" : "ended",
      elapsedSeconds,
    });
    if (!body) {
      setHistoryNote("unavailable");
      return;
    }
    return saveLog(body);
  }, [finished, ended, saveLog]);

  useEffect(() => {
    function onSignedIn() {
      const body = pendingLog.current;
      if (!body || !sawComplete.current) return;
      saveLog(body);
    }
    window.addEventListener(signedInEvent, onSignedIn);
    return () => window.removeEventListener(signedInEvent, onSignedIn);
  }, [saveLog]);

  const cueWatch: CueWatch = {
    running,
    finished,
    kind: workRest ? "intervals" : emom ? "emom" : stopwatch ? "stopwatch" : "countdown",
    phase: interval?.phase ?? "work",
    round: workRest ? interval?.round ?? 0
      : emom ? Math.floor(((timed?.minute ?? 1) - 1) / Math.max(sequence.length, 1)) + 1
      : stopwatch ? stopwatchRound ?? 1
      : manual?.round ?? 1,
    slot: workRest ? interval?.exerciseIndex ?? -1
      : emom ? timed?.minute ?? 0
      : stopwatch ? checklistIndex
      : manual?.index ?? 0,
  };
  const cueKey = `${cueWatch.running}:${cueWatch.finished}:${cueWatch.kind}:${cueWatch.phase}:${cueWatch.round}:${cueWatch.slot}`;
  useEffect(() => {
    const cue = nextCue(heard.current, cueWatch);
    heard.current = cueWatch;
    if (cue && sound) playTimerCue(cue);
  }, [cueKey, sound]);
  useEffect(() => { setSound(readTimerSound()); }, []);

  function toggleSound() {
    const on = !sound;
    setSound(on);
    writeTimerSound(on);
    if (on) playTimerCue("work");
  }

  const label = emom ? modeLabels.emom : workRest ? modeLabels.workRest : modeLabels.forTime;

  const phaseLabel = { ready: "Ready", running: "In progress", paused: "Paused", ended: "Ended", complete: "Complete" }[clock.phase];
  const primaryAction = running ? "pause" : paused ? "resume" : "start";
  const primaryLabel = running ? "Pause" : paused ? "Resume" : finished || ended ? `Restart ${label}` : `Start ${label}`;
  const PrimaryIcon = running ? Pause : finished || ended ? RotateCcw : Play;
  const canStep = running && (manual !== null || stopwatch);
  const roundProgress = stopwatchRounds
    ? Math.min((finished ? stopwatchRounds : roundIndex), stopwatchRounds)
    : 0;
  const clockLabel = ended || stopwatch ? "Elapsed time"
    : emom ? "Current minute remaining"
      : interval ? `${intervalPhase} time remaining`
        : "Session remaining";
  const sessionRemaining = Number.isFinite(durationMs) ? durationMs - elapsedMs : 0;
  const displayMs = stopwatch || ended
    ? actualMs
    : emom ? timed?.minuteRemainingMs ?? 0
      : interval?.phaseRemainingMs ?? sessionRemaining;
  const clockValue = stopwatch || ended ? formatElapsed(displayMs) : formatRemaining(displayMs);
  const progressMax = emom ? minuteMs
    : workRest ? interval?.phaseDurationMs ?? plan.schedule.workMs
      : stopwatch ? Math.max(stopwatchRounds ?? 1, 1)
        : durationMs;
  const progress = emom || workRest
    ? finished ? progressMax : ended ? 0 : progressMax - (emom ? timed?.minuteRemainingMs ?? 0 : interval?.phaseRemainingMs ?? sessionRemaining)
    : stopwatch ? (finished ? stopwatchRounds ?? 1 : roundProgress)
      : elapsedMs;
  const positionLabel = emom
    ? finished ? `${plan.totalMinutes} of ${plan.totalMinutes} minutes` : `Minute ${timed?.minute ?? 1} of ${plan.totalMinutes}`
    : workRest ? interval ? `Round ${interval.round} of ${plan.schedule.rounds} · Interval ${interval.interval}/${plan.schedule.steps}`
      : `${plan.schedule.steps} work ${plan.schedule.steps === 1 ? "interval" : "intervals"} complete`
      : stopwatch && stopwatchRounds
        ? finished ? `${stopwatchRounds} of ${stopwatchRounds} rounds` : `Round ${stopwatchRound} of ${stopwatchRounds}`
        : manual ? `Round ${manual.round}${countdownRounds === undefined ? "" : ` of ${countdownRounds}`}` : modeLabels.forTime;

  const status = active && interval
    ? `${intervalPhase}. ${positionLabel}.${interval.phase === "work" && intervalExercise ? ` ${intervalExercise.name}.` : ""} Next: ${intervalNext}.`
    : active && stopwatch
      ? `${positionLabel}. Complete every listed exercise, then mark the round done.`
      : active && position ? `${positionLabel}. ${position.current.name}. ${position.next ? `Next: ${position.next.name}.` : "Last movement."}` : "";

  function toggleClock() {
    if (primaryAction === "start") {
      setManualStep(0);
      setChecklistIndex(0);
      setScheduleOffset(0);
      setFocused(true);
    }
    send(primaryAction);
  }

  function advance() {
    if (!canStep) return;
    if (stopwatch) {
      setChecklistIndex(0);
      if (stopwatchHasNext) setManualStep((step) => step + 1);
      else {
        send("finish");
        primary.current?.focus();
      }
      return;
    }
    if (!manual) return;
    if (manual.next) setManualStep((step) => step + 1);
    else {
      send("finish");
      primary.current?.focus();
    }
  }

  const resting = interval?.phase === "rest";
  const timedSteps = emom ? timedNeighbors(elapsedMs, durationMs, minuteMs)
    : workRest ? timedNeighbors(elapsedMs, durationMs, plan.schedule.workMs, plan.schedule.restMs)
      : null;
  const index = stopwatch ? checklistIndex : interval?.exerciseIndex ?? manual?.index
    ?? (timed ? (timed.minute - 1) % sequence.length : 0);
  const current = resting ? undefined : sequence[index];
  const hasPrevious = timedSteps ? timedSteps.previous !== undefined : manualStep > 0;
  const previous = stopwatch ? sequence[index - 1]
    : hasPrevious ? sequence[resting ? index : index === 0 ? sequence.length - 1 : index - 1] : undefined;
  const next = stopwatch ? sequence[index + 1] : interval ? upcoming : position?.next;

  function move(direction: "previous" | "next") {
    if (!running || !(direction === "previous" ? previous : next)) return;
    const delta = direction === "previous" ? -1 : 1;
    if (stopwatch) setChecklistIndex(index + delta);
    else if (timedSteps) {
      const offset = timedSteps[direction];
      if (offset === undefined) return;
      const time = performance.now();
      const actual = elapsedAt(clock, time, deadline);
      if (actual >= deadline) return;
      setScheduleOffset(offset - actual);
      setClock({ clock, now: time });
    } else setManualStep(manualStep + delta);
  }

  const display = (
    <div className="timer-display" data-interval-phase={ended ? undefined : interval?.phase}>
      <span className="micro"><Timer size={15} aria-hidden="true" /> {
        paused ? "Paused"
          : ended ? "Elapsed before ending"
            : emom ? "This minute"
              : interval ? `${intervalPhase} · time remaining`
                : stopwatch ? "Elapsed"
                  : "Session remaining"
      }</span>
      <span className="timer-digits" role="timer" aria-label={clockLabel}>{clockValue}</span>
      <progress
        aria-label={emom ? "Current minute progress" : workRest ? "Interval progress" : stopwatch ? "Round progress" : "Session time elapsed"}
        max={progressMax}
        value={progress}
      />
      {(emom || (workRest && !finished)) && <span className="timer-session-remaining"><Clock3 size={15} aria-hidden="true" /> <span role="timer" aria-label="Session remaining">{formatRemaining(sessionRemaining)}</span> session remaining</span>}
      {stopwatch && stopwatchRounds && !ended && !focused && (
        <span className="timer-session-remaining">
          <Clock3 size={15} aria-hidden="true" />
          {finished
            ? `${stopwatchRounds} of ${stopwatchRounds} rounds complete`
            : `Round ${stopwatchRound} of ${stopwatchRounds}`}
          {plan.estimatedMinutes ? ` · about ${plan.estimatedMinutes} min typical` : ""}
        </span>
      )}
      {interval && !ended && !intervalExercise && <p className="timer-target">Next: {intervalNext}</p>}
    </div>
  );

  return (
    <div className={`timer-grid${sequence.length ? "" : " timer-only"}`}>
      <section className="timer-panel" aria-label={`${label} timer`}>
        <div className="timer-panel-head">
          <span className="micro timer-phase" data-phase={clock.phase}><span className="timer-phase-dot" /> {phaseLabel}</span>
          <span className="micro timer-minute-label">{positionLabel}</span>
          <span className="timer-head-actions">
            <SoundButton sound={sound} onToggle={toggleSound} />
            {!finished && !ended && <button type="button" className="workout-control timer-expand" onClick={() => setFocused(true)}>
              <Maximize size={16} aria-hidden="true" /> Full screen
            </button>}
          </span>
        </div>
        <p className="workout-sr-only" role="status">{phaseLabel}{status && `. ${status}`}</p>
        {display}
        {finished || ended ? (
          <div className="timer-result">
            <h2>{finished ? "Session complete." : "Session ended."}</h2>
            <p>{finished
              ? stopwatch
                ? `Finished in ${formatElapsed(elapsedMs)}.${plan.estimatedMinutes ? ` Typical session is about ${plan.estimatedMinutes} minutes.` : ""}`
                : elapsedMs < durationMs ? "You finished all planned rounds." : "You reached the end of the session timer."
              : stopwatch
                ? `Stopped after ${formatElapsed(elapsedMs)}.`
                : "The timer stopped early."} You can restart from the beginning.</p>
            <HistoryNote note={historyNote} onSignIn={() => { setFocused(false); requestSignIn(); }} />
          </div>
        ) : intervalExercise && interval ? (
          <div className="timer-exercise">
            <div>
              <p className="micro">{!active ? "First exercise" : interval.phase === "rest" ? "Last exercise" : "Current exercise"}</p>
              <h2>{intervalExercise.name}</h2>
            </div>
            <div><p className="micro">Next</p><p>{intervalNext}</p></div>
          </div>
        ) : stopwatch ? (
          <div className="timer-exercise">
            <div>
              <p className="micro">{active ? "This round" : "Round checklist"}</p>
              <h2>{finished ? "All rounds complete" : `Complete round ${stopwatchRound}`}</h2>
              <p className="timer-target">
                {stopwatchHasNext ? "Mark the round done when every movement is finished." : "Mark finish when this last round is done."}
              </p>
            </div>
            <div>
              <p className="micro">Next</p>
              <p>{stopwatchHasNext ? `Round ${(stopwatchRound ?? 0) + 1}` : "Finish the session"}</p>
            </div>
          </div>
        ) : position && (
          <div className="timer-exercise">
            <div>
              <p className="micro">{active ? "Current exercise" : "First exercise"}</p>
              <h2>{position.current.name}</h2>
              {position.current.target && <p className="timer-target">{position.current.target}</p>}
            </div>
            <div><p className="micro">Next</p><p>{position.next?.name ?? "Finish the session"}</p></div>
          </div>
        )}

        <div className="timer-actions">
          <button type="button" ref={primary} className="button button-primary" onClick={toggleClock}>
            <PrimaryIcon size={19} aria-hidden="true" /> {primaryLabel}
          </button>
          {active && <button type="button" className="workout-control timer-end" onClick={() => { send("end"); primary.current?.focus(); }}>
            <Square size={15} aria-hidden="true" /> End session
          </button>}
          {!active && <Link className="secondary-link" href={backLink.href}><ArrowLeft size={17} aria-hidden="true" /> {backLink.label}</Link>}
        </div>
        {active && (manual || stopwatch) && <div className="timer-actions timer-step-actions">
          <button type="button" className="workout-control" aria-disabled={!canStep || manualStep === 0} onClick={() => {
            if (canStep && manualStep > 0) {
              setChecklistIndex(0);
              setManualStep((step) => step - 1);
            }
          }}><ArrowLeft size={16} aria-hidden="true" /> {stopwatch ? "Previous round" : "Previous exercise"}</button>
          <button type="button" className="workout-control" aria-disabled={!canStep} onClick={advance}>
            {stopwatch
              ? <>{stopwatchHasNext ? "Round done" : "Finish workout"} <ArrowRight size={16} aria-hidden="true" /></>
              : <>{manual?.next ? manual.index + 1 === sequence.length ? "Next round" : "Next exercise" : "Finish workout"} <ArrowRight size={16} aria-hidden="true" /></>}
          </button>
        </div>}
      </section>

      {sequence.length > 0 && <aside className="workout-panel timer-order" aria-labelledby="run-order-title">
        <div className="workout-panel-head">
          <p className="eyebrow micro">Session order</p>
          <h2 id="run-order-title">{emom || workRest ? "The rotation" : "The checklist"}</h2>
          <p>{emom
            ? "Start the listed movement at the top of each minute. Repeat the order until the session ends."
            : workRest ? "Follow the exercise order for each round. The timer changes from work to rest and advances automatically."
              : stopwatch
                ? "Work through every movement in the round, then tap Round done. The stopwatch only records elapsed time."
                : "Rest as needed. Advance to the next movement when you’re ready; the clock keeps running."}</p>

        </div>
        <ol className="run-order-list" role="list">
          {sequence.map((exercise, index) => {
            const current = active && (
              workRest ? interval?.phase === "work" && intervalExercise?.key === exercise.key
                : stopwatch ? !finished
                  : position?.current.key === exercise.key
            );
            return (
              <li key={exercise.key} aria-current={current && !stopwatch ? "step" : undefined}>
                <span className="order-index micro" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <div><span>{exercise.name}</span>{exercise.target && <p className="timer-target">{exercise.target}</p>}</div>
                {current && !stopwatch && <span className="micro rotation-now">Now</span>}
              </li>
            );
          })}
        </ol>
      </aside>}

      {focused && (
        <FocusView
          label={label}
          position={workRest && interval ? `Round ${interval.round} of ${plan.schedule.rounds}` : positionLabel}
          result={finished || ended ? { finished, actualMs } : undefined}
          historyNote={historyNote}
          onSignIn={() => { setFocused(false); requestSignIn(); }}
          sound={sound}
          onToggleSound={toggleSound}
          onClose={() => setFocused(false)}
          onRestart={toggleClock}
        >
          <div className="focus-clock">{display}</div>
          {sequence.length > 0 && <div className="focus-movement" role="status">
            {current && <MovementLoop key={current.key} movement={current.key} running={running} />}
            {current && <span className="micro focus-count">Exercise {index + 1} of {sequence.length}</span>}
            <div>
              <h2>{resting ? "Rest" : current?.name}</h2>
              {resting ? <p>Up next: {next?.name}</p> : current?.target && <p>{cleanSampleTarget(current.target)}</p>}
            </div>
          </div>}
          <div className="focus-controls">
            {sequence.length > 0 && <div className="focus-neighbors">
              <button type="button" disabled={!running || !previous} onClick={() => move("previous")}>
                <span className="micro"><ArrowLeft size={17} aria-hidden="true" /> Previous <span>exercise</span></span>
                {previous?.name ?? "Start"}
              </button>
              <button type="button" disabled={!running || !next} onClick={() => move("next")}>
                <span className="micro">Next <span>exercise</span> <ArrowRight size={17} aria-hidden="true" /></span>
                {next?.name ?? (stopwatch && stopwatchHasNext ? "End of round" : "Finish")}
              </button>
            </div>}
            <div className="focus-actions">
              <button type="button" className={stopwatch && running ? undefined : "focus-primary"} onClick={toggleClock}>
                <PrimaryIcon size={22} aria-hidden="true" /> {primaryLabel}
              </button>
              {running && (stopwatch || (manual && !manual.next)) && <button type="button" className="focus-primary" onClick={advance}>
                <Check size={22} aria-hidden="true" /> {stopwatchHasNext ? "Round done" : "Finish workout"}
              </button>}
              {paused && <button type="button" onClick={() => send("end")}>
                <Square size={17} aria-hidden="true" /> End session
              </button>}
            </div>
          </div>
        </FocusView>
      )}
    </div>
  );
}

function HistoryNote({ note, onSignIn }: {
  note: "hidden" | "saving" | "saved" | "sign-in" | "unavailable";
  onSignIn: () => void;
}) {
  if (note === "hidden") return null;
  return (
    <p className="timer-history-note" role="status">
      {note === "saving" ? "Saving to your history…"
        : note === "saved" ? <>Saved to your <Link href="/history">history</Link>.</>
          : note === "sign-in" ? <><button type="button" onClick={onSignIn}>Sign in</button> to keep this session in your <Link href="/history">history</Link>.</>
            : "This session stayed on this device. History couldn’t be saved."}
    </p>
  );
}

function SoundButton({ sound, onToggle }: { sound: boolean; onToggle: () => void }) {
  const Icon = sound ? Volume2 : VolumeOff;
  return (
    <button type="button" className="workout-control timer-sound" aria-pressed={sound} aria-label={sound ? "Sound on" : "Sound off"} onClick={onToggle}>
      <Icon aria-hidden="true" />
    </button>
  );
}

function FocusView({ label, position, result, historyNote, onSignIn, sound, onToggleSound, onClose, onRestart, children }: {
  label: string;
  position: string;
  result?: { finished: boolean; actualMs: number };
  historyNote: "hidden" | "saving" | "saved" | "sign-in" | "unavailable";
  onSignIn: () => void;
  sound: boolean;
  onToggleSound: () => void;
  onClose: () => void;
  onRestart: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  const showingResult = !!result;
  useLayoutEffect(() => {
    close.current?.focus();
  }, [showingResult]);

  return (
    <dialog ref={dialog} className="focus-player" aria-label={`${label} workout`} onCancel={onClose}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>("button:enabled");
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (event.target === (event.shiftKey ? first : last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }}>
      <div className="focus-layout">
        <div className="focus-heading">
          <div>
            <span className="micro focus-mode">{label}</span>
            <span className="micro" role="status">
              {result ? result.finished ? "Complete" : "Ended" : position !== label ? position : ""}
            </span>
          </div>
          <div className="focus-heading-actions">
            <SoundButton sound={sound} onToggle={onToggleSound} />
            <button ref={close} type="button" aria-label="Close full screen" onClick={onClose}><X aria-hidden="true" /></button>
          </div>
        </div>
        {result ? <>
          <div className="focus-clock">
            <h2>{result.finished ? "Session complete." : "Session ended."}</h2>
            <span className="timer-digits">{formatElapsed(result.actualMs)}</span>
            <span className="micro">Elapsed time</span>
            <HistoryNote note={historyNote} onSignIn={onSignIn} />
          </div>
          <div className="focus-controls">
            <div className="focus-actions">
              <button type="button" onClick={onRestart}><RotateCcw size={20} aria-hidden="true" /> Restart</button>
              <button type="button" className="focus-primary" onClick={onClose}>Done</button>
            </div>
          </div>
        </> : children}
      </div>
    </dialog>
  );
}
