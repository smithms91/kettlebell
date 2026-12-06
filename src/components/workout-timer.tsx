"use client";

import { ArrowLeft, ArrowRight, Clock3, Pause, Play, RotateCcw, Square, Timer } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { intervalPosition, type IntervalSchedule } from "@/workout/intervals";
import { modeLabels } from "@/workout/mode-labels";
import {
  elapsedAt, emomPosition, formatElapsed, formatRemaining, manualPosition, minuteMs, readyTimer, settleTimer,
  type TimerAction,
} from "@/workout/timer";


type Movement = { key: string | number; name: string; target?: string };
export type TimerPlan =
  | { mode: "emom"; totalMinutes: number }
  | { mode: "countdown"; totalSeconds: number; rounds?: number }
  | { mode: "stopwatch"; rounds: number; estimatedMinutes?: number }
  | { mode: "intervals"; schedule: IntervalSchedule };

export function WorkoutTimer({ sequence, plan, backLink }: {
  sequence: readonly Movement[];
  plan: TimerPlan;
  backLink: { href: string; label: string };
}) {
  const [{ clock, now }, setClock] = useState({ clock: readyTimer, now: 0 });
  const [manualStep, setManualStep] = useState(0);
  const emom = plan.mode === "emom";
  const workRest = plan.mode === "intervals";
  const stopwatch = plan.mode === "stopwatch";
  const countdown = plan.mode === "countdown";
  const durationMs = emom ? plan.totalMinutes * minuteMs
    : workRest ? plan.schedule.durationMs
      : stopwatch ? Number.POSITIVE_INFINITY
        : plan.totalSeconds * 1000;
  const primary = useRef<HTMLButtonElement>(null);

  const send = useCallback((type: TimerAction["type"]) => {
    const time = performance.now();
    setClock(({ clock }) => ({ clock: settleTimer(clock, { type, now: time }, durationMs), now: time }));
  }, [durationMs]);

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
  const elapsedMs = elapsedAt(clock, now, durationMs);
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
    ? Math.floor(elapsedMs / 1000) * 1000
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

  function advance() {
    if (!canStep) return;
    if (stopwatch) {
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

  return (
    <div className={`timer-grid${sequence.length ? "" : " timer-only"}`}>
      <section className="timer-panel" aria-label={`${label} timer`}>

        <div className="timer-panel-head">
          <span className="micro timer-phase" data-phase={clock.phase}><span className="timer-phase-dot" /> {phaseLabel}</span>
          <span className="micro timer-minute-label">{positionLabel}</span>
        </div>
        <p className="workout-sr-only" role="status">{phaseLabel}{status && `. ${status}`}</p>
        <div className="timer-display" data-interval-phase={ended ? undefined : interval?.phase}>
          <span className="micro"><Timer size={15} aria-hidden="true" /> {
            ended ? "Elapsed before ending"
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
          {stopwatch && stopwatchRounds && !ended && (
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
          <button type="button" ref={primary} className="button button-primary" onClick={() => {
            if (primaryAction === "start") setManualStep(0);
            send(primaryAction);
          }}>
            <PrimaryIcon size={19} aria-hidden="true" /> {primaryLabel}
          </button>
          {active && <button type="button" className="workout-control timer-end" onClick={() => { send("end"); primary.current?.focus(); }}>
            <Square size={15} aria-hidden="true" /> End session
          </button>}
          {!active && <Link className="secondary-link" href={backLink.href}><ArrowLeft size={17} aria-hidden="true" /> {backLink.label}</Link>}
        </div>
        {active && (manual || stopwatch) && <div className="timer-actions timer-step-actions">
          <button type="button" className="workout-control" aria-disabled={!canStep || manualStep === 0} onClick={() => {
            if (canStep && manualStep > 0) setManualStep((step) => step - 1);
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
    </div>
  );
}
