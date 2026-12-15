"use client";

import { useId, useState } from "react";
import { WorkoutTimer, type TimerPlan } from "@/components/workout-timer";
import type { EmomPace } from "@/workout/draft";
import { sessionContext } from "@/workout/history";
import { defaultIntervals, intervalSchedule } from "@/workout/intervals";
import { modeLabels } from "@/workout/mode-labels";

type Movement = { key: string | number; name: string; target?: string };
type FlexibleMode = "stopwatch" | "emom" | "intervals";

function withTargets(sequence: readonly Movement[], show: boolean) {
  return show ? sequence : sequence.map(({ key, name }) => ({ key, name }));
}

export function SampleSessionPlayer({
  title,
  exerciseIds,
  sequence,
  format,
  backLink,
  session,
}: {
  title: string;
  exerciseIds: readonly number[];
  sequence: readonly Movement[];
  format: string;
  backLink: { href: string; label: string };
  session:
    | { kind: "emom"; totalMinutes: number }
    | { kind: "flexible"; rounds: number; estimatedMinutes: number };
}) {
  const modeId = useId();
  const paceId = useId();
  const [mode, setMode] = useState<FlexibleMode>(
    session.kind === "emom" ? "emom" : "stopwatch",
  );
  const [emomPace, setEmomPace] = useState<EmomPace>("reps");

  const emomMinutes = session.kind === "emom"
    ? session.totalMinutes
    : Math.max(1, session.rounds * sequence.length);
  const intervals = session.kind === "flexible"
    ? { ...defaultIntervals, rounds: session.rounds }
    : null;
  const schedule = intervals ? intervalSchedule(intervals, sequence.length) : undefined;

  const usingEmom = session.kind === "emom" || mode === "emom";
  const showTargets = usingEmom ? emomPace === "reps" : mode === "stopwatch";
  const playSequence = withTargets(sequence, showTargets);

  const plan: TimerPlan | undefined = usingEmom
    ? { mode: "emom", totalMinutes: emomMinutes }
    : mode === "stopwatch" && session.kind === "flexible"
      ? { mode: "stopwatch", rounds: session.rounds, estimatedMinutes: session.estimatedMinutes }
      : schedule ? { mode: "intervals", schedule } : undefined;

  const emomHint = emomPace === "reps"
    ? `${emomMinutes}-minute EMOM. Hit the listed reps, then rest until the next minute starts.`
    : `${emomMinutes}-minute EMOM. Work the movement for the full minute, then switch.`;

  const hint = usingEmom
    ? "Set whether each minute is rep-based or continuous work below."
    : mode === "stopwatch"
      ? `Checklist + stopwatch for ${format.toLowerCase()}. Finish the whole round, then tap Round done.`
      : schedule && intervals
        ? `${intervals.workSeconds}s work / ${intervals.restSeconds}s rest · ${session.rounds} rounds. Work the full interval — no rep target needed.`
        : "This work/rest setup is too long. Switch modes or shorten the session.";


  const paceToggle = usingEmom && (
    <fieldset className="sample-mode-toggle sample-pace-toggle">
      <legend className="micro">EMOM pace</legend>
      <div className="timer-mode-options" role="radiogroup" aria-label="EMOM pace">
        <label>
          <input
            type="radio"
            name={paceId}
            checked={emomPace === "reps"}
            onChange={() => setEmomPace("reps")}
          />
          Reps, then rest
        </label>
        <label>
          <input
            type="radio"
            name={paceId}
            checked={emomPace === "fullMinute"}
            onChange={() => setEmomPace("fullMinute")}
          />
          Full minute
        </label>
      </div>
      <p className="workout-hint">{emomHint}</p>
    </fieldset>
  );

  if (session.kind === "emom") {
    return (
      <div className="sample-player">
        {paceToggle}
        <WorkoutTimer
          key={emomPace}
          sequence={playSequence}
          plan={{ mode: "emom", totalMinutes: session.totalMinutes }}
          backLink={backLink}
          session={sessionContext(title, "sample", playSequence, exerciseIds, { mode: "emom", totalMinutes: session.totalMinutes }, emomPace)}
        />
      </div>
    );
  }

  return (
    <div className="sample-player">
      <fieldset className="sample-mode-toggle">
        <legend className="micro">Timer format</legend>
        <div className="timer-mode-options" role="radiogroup" aria-label="Timer format">
          <label>
            <input
              type="radio"
              name={modeId}
              checked={mode === "emom"}
              onChange={() => setMode("emom")}
            />
            {modeLabels.emom}
          </label>
          <label>
            <input
              type="radio"
              name={modeId}
              checked={mode === "stopwatch"}
              onChange={() => setMode("stopwatch")}
            />
            {modeLabels.forTime}
          </label>
          <label>
            <input
              type="radio"
              name={modeId}
              checked={mode === "intervals"}
              onChange={() => setMode("intervals")}
              disabled={!schedule}
            />
            {modeLabels.workRest}
          </label>
        </div>
        <p className="workout-hint">{hint}</p>
      </fieldset>
      {paceToggle}
      {plan ? (
        <WorkoutTimer
          key={`${mode}-${emomPace}`}
          sequence={playSequence}
          plan={plan}
          backLink={backLink}
          session={sessionContext(title, "sample", playSequence, exerciseIds, plan, emomPace)}
        />
      ) : (
        <p className="workout-error">Choose EMOM or For time for this session.</p>
      )}
    </div>
  );
}
