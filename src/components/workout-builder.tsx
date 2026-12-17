"use client";

import { ArrowDown, ArrowRight, ArrowUp, Bookmark, Check, Plus, Search, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import { emptyFilters, filterExercises } from "@/data/exercise-filters";
import type { ExerciseSummary } from "@/data/exercise-types";
import {
  composeTarget, maxMinutes, minMinutes, moveExercise, moveTargets, parseTimerDuration,
  hasRequiredTargets, sessionPresets, showExerciseTargets, splitTarget, targetUnitLabel, type EmomPace, type TimerMode,
} from "@/workout/draft";

import { updateDraft, useWorkoutDraft } from "@/workout/draft-store";
import { intervalPresets, intervalSchedule, maxIntervalRounds, maxIntervalSeconds, maxIntervalSessionMinutes, parseIntervalSettings, type IntervalSettings } from "@/workout/intervals";
import { modeLabels } from "@/workout/mode-labels";
import { formatRemaining } from "@/workout/timer";
import { DraftNotice } from "./workout-draft-notice";

type IntervalInput = Record<keyof IntervalSettings, string>;
const intervalFields = [
  { field: "workSeconds", label: "Work seconds", min: 1, max: maxIntervalSeconds },
  { field: "restSeconds", label: "Rest seconds", min: 0, max: maxIntervalSeconds },
  { field: "rounds", label: "Rounds", min: 1, max: maxIntervalRounds },
] as const;

export function WorkoutBuilder({ exercises, fixtureMode, accountAvailable, editingId }: {
  exercises: readonly ExerciseSummary[];
  fixtureMode: boolean;
  accountAvailable: boolean;
  editingId?: string;
}) {
  const { draft, storage } = useWorkoutDraft();
  const [query, setQuery] = useState("");
  const [durationInput, setDurationInput] = useState<{ minutes: string; seconds: string } | null>(null);
  const [durationCustom, setDurationCustom] = useState(false);
  const [intervalInput, setIntervalInput] = useState<IntervalInput | null>(null);
  const [intervalCustom, setIntervalCustom] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const durationId = useId();
  const orderHeading = useRef<HTMLHeadingElement>(null);
  const targetUnits = useRef(new Map<number, string>());
  const results = filterExercises(exercises, { ...emptyFilters, query });
  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const selectedIds = new Set(draft.exerciseIds);
  const unavailable = draft.exerciseIds.some((id) => !byId.has(id));
  const emom = draft.mode === "emom";
  const workRest = draft.mode === "intervals";
  const showTargets = showExerciseTargets(draft);
  const targetsReady = hasRequiredTargets(draft);
  const duration = durationInput ?? {
    minutes: String(Math.floor(draft.durationSeconds / 60)),
    seconds: String(draft.durationSeconds % 60),
  };
  const validDuration = parseTimerDuration(emom ? "emom" : "countdown", duration.minutes, duration.seconds);
  const intervalValues = intervalInput ?? {
    workSeconds: String(draft.intervals.workSeconds),
    restSeconds: String(draft.intervals.restSeconds),
    rounds: String(draft.intervals.rounds),
  };
  const intervals = parseIntervalSettings(intervalValues);
  const schedule = intervals ? intervalSchedule(intervals, draft.exerciseIds.length) : undefined;
  const canRun = storage !== "loading" && (workRest ? schedule !== undefined : validDuration !== undefined)
    && (!emom || draft.exerciseIds.length > 0) && targetsReady && !unavailable;
  const launchLabel = emom
    ? `Open ${modeLabels.emom} timer`
    : workRest
      ? `Open ${modeLabels.workRest} timer`
      : `Open ${modeLabels.forTime} timer`;
  const matchedDuration = sessionPresets.find((minutes) => validDuration === minutes * 60);
  const durationSelectValue = !durationCustom && matchedDuration !== undefined ? String(matchedDuration) : "custom";
  const matchedInterval = intervals
    ? intervalPresets.find((preset) => preset.workSeconds === intervals.workSeconds && preset.restSeconds === intervals.restSeconds)
    : undefined;
  const intervalSelectValue = !intervalCustom && matchedInterval
    ? `${matchedInterval.workSeconds}-${matchedInterval.restSeconds}`
    : "custom";

  function chooseDuration(minutes: string, seconds: string) {
    setDurationInput({ minutes, seconds });
    const durationSeconds = parseTimerDuration(emom ? "emom" : "countdown", minutes, seconds);
    if (durationSeconds !== undefined) updateDraft((current) => ({ ...current, durationSeconds }));
  }

  function chooseMode(mode: TimerMode) {
    setDurationInput(null);
    setDurationCustom(false);
    setIntervalInput(null);
    setIntervalCustom(false);
    updateDraft((current) => ({
      ...current,
      mode,
      durationSeconds: mode === "emom" ? Math.ceil(current.durationSeconds / 60) * 60 : current.durationSeconds,
    }));
  }

  function chooseDurationOption(value: string) {
    if (value === "custom") {
      setDurationCustom(true);
      return;
    }
    setDurationCustom(false);
    setDurationInput(null);
    chooseDuration(value, "0");
  }

  function chooseIntervalOption(value: string) {
    if (value === "custom") {
      setIntervalCustom(true);
      return;
    }
    const preset = intervalPresets.find((item) => `${item.workSeconds}-${item.restSeconds}` === value);
    if (!preset) return;
    setIntervalCustom(false);
    chooseIntervals({
      ...intervalValues,
      workSeconds: String(preset.workSeconds),
      restSeconds: String(preset.restSeconds),
    });
  }

  function chooseEmomPace(emomPace: EmomPace) {
    updateDraft((current) => ({ ...current, emomPace }));
  }

  function chooseIntervals(values: IntervalInput) {
    setIntervalInput(values);
    const intervals = parseIntervalSettings(values);
    if (intervals) updateDraft((current) => ({ ...current, intervals }));
  }

  function add(exercise: ExerciseSummary) {
    updateDraft((current) => current.exerciseIds.includes(exercise.id)
      ? current
      : {
        ...current,
        exerciseIds: [...current.exerciseIds, exercise.id],
        targets: [...current.targets, ""],
      });
    setAnnouncement(`${exercise.name} added to the workout.`);
  }

  function move(id: number, name: string, direction: -1 | 1) {
    updateDraft((current) => {
      const index = current.exerciseIds.indexOf(id);
      const exerciseIds = moveExercise(current.exerciseIds, index, direction);
      if (exerciseIds === current.exerciseIds) return current;
      return {
        ...current,
        exerciseIds,
        targets: moveTargets(current.targets, index, direction),
      };
    });
    setAnnouncement(`${name} moved ${direction === -1 ? "up" : "down"}.`);
  }

  function setTarget(index: number, value: string) {
    updateDraft((current) => {
      const targets = [...current.targets];
      targets[index] = value;
      return { ...current, targets };
    });
  }


  return (
    <>
      <DraftNotice storage={storage} />
      <p className="workout-sr-only" role="status">{announcement}</p>
      <div className="workout-builder-grid">
        <section className="workout-panel" aria-labelledby="order-title">
          <div className="workout-panel-head">
            <p className="eyebrow micro">01 / Set your order</p>
            <h2 id="order-title" ref={orderHeading} tabIndex={-1}>Workout order</h2>
            <p>{emom ? "One movement starts each minute. When the list ends, it repeats in the same order."
              : workRest ? "Each work interval moves to the next exercise. One pass through the list is a round."
                : "Follow this order at your own pace, or leave it empty to use just the clock."}</p>
          </div>
          {draft.exerciseIds.length ? (
            <ol className="order-list" role="list">
              {draft.exerciseIds.map((id, index) => {
                const exercise = byId.get(id);
                const name = exercise?.name ?? `Unavailable exercise #${id}`;
                const targetId = `${durationId}-target-${id}`;
                const parsed = splitTarget(draft.targets[index] ?? "");
                const unit = parsed.amount ? parsed.unit : targetUnits.current.get(id) ?? "reps";
                return (
                  <li key={id} className={showTargets ? "order-item-with-target" : undefined}>
                    <span className="order-index micro" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                    <div className="order-main">
                      <span className="order-name" title={name}>{name}</span>
                      {showTargets && (
                        <label className="order-target" htmlFor={targetId}>
                          <span className="workout-sr-only">{name} amount</span>
                          <span className="order-target-field">
                            <input
                              id={targetId}
                              type="number"
                              inputMode="numeric"
                              min={1}
                              max={999}
                              autoComplete="off"
                              required
                              aria-invalid={!parsed.amount || Number(parsed.amount) < 1}
                              aria-label={`${name} amount in ${targetUnitLabel(unit)}`}
                              value={parsed.amount}
                              disabled={storage === "loading"}
                              onChange={(event) => {
                                const digits = event.target.value.replace(/\D/g, "").slice(0, 3);
                                targetUnits.current.set(id, unit);
                                setTarget(index, composeTarget(digits, unit));
                              }}
                            />
                            <span className="order-target-unit">{targetUnitLabel(unit)}</span>
                          </span>
                        </label>
                      )}
                    </div>
                    <div className="order-actions">
                      <button type="button" className="workout-control" aria-label={`Move ${name} up`} aria-disabled={index === 0} onClick={() => { if (index > 0) move(id, name, -1); }}>
                        <ArrowUp size={17} aria-hidden="true" />
                      </button>
                      <button type="button" className="workout-control" aria-label={`Move ${name} down`} aria-disabled={index === draft.exerciseIds.length - 1} onClick={() => { if (index < draft.exerciseIds.length - 1) move(id, name, 1); }}>
                        <ArrowDown size={17} aria-hidden="true" />
                      </button>
                      <button type="button" className="workout-control order-remove" aria-label={`Remove ${name}`} onClick={() => {
                        orderHeading.current?.focus();
                        updateDraft((current) => {
                          const at = current.exerciseIds.indexOf(id);
                          return {
                            ...current,
                            exerciseIds: current.exerciseIds.filter((exerciseId) => exerciseId !== id),
                            targets: current.targets.filter((_, targetIndex) => targetIndex !== at),
                          };
                        });
                        setAnnouncement(`${name} removed.`);
                      }}>
                        <Trash2 className="order-remove-trash" size={16} aria-hidden="true" />
                        <X className="order-remove-x" size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : <p className="workout-empty">{emom ? `No exercises yet. Add at least one for ${modeLabels.emom}, or choose another timer.`
            : workRest ? "No exercises yet. Use a standalone interval clock with one work interval per round."
              : `No exercises yet. You can run ${modeLabels.forTime} on its own.`}</p>}
          {unavailable && <p className="workout-error">Remove unavailable exercises before opening the timer.</p>}
          {showTargets && draft.exerciseIds.length > 0 && !targetsReady && (
            <p className="workout-error">Enter a number for each exercise.</p>
          )}

          <fieldset className="duration-controls" disabled={storage === "loading"}>
            <label className="builder-select" htmlFor={`${durationId}-mode`}>Timer format
              <select id={`${durationId}-mode`} value={draft.mode} onChange={(event) => {
                const mode = event.target.value;
                if (mode === "emom" || mode === "countdown" || mode === "intervals") chooseMode(mode);
              }}>
                <option value="emom">{modeLabels.emom}</option>
                <option value="countdown">{modeLabels.forTime}</option>
                <option value="intervals">{modeLabels.workRest}</option>
              </select>
            </label>
          </fieldset>
          {emom && (
            <fieldset className="duration-controls" disabled={storage === "loading"}>
              <label className="builder-select" htmlFor={`${durationId}-pace`}>EMOM pace
                <select id={`${durationId}-pace`} value={draft.emomPace} onChange={(event) => {
                  const pace = event.target.value;
                  if (pace === "reps" || pace === "fullMinute") chooseEmomPace(pace);
                }}>
                  <option value="reps">Reps and rest</option>
                  <option value="fullMinute">Full minute</option>
                </select>
              </label>
              <p className="workout-hint">
                {draft.emomPace === "reps"
                  ? "Finish the listed reps, then rest until the next minute."
                  : "Work the movement for the full minute, then switch."}
              </p>
            </fieldset>
          )}
          {workRest ? <fieldset className="duration-controls" disabled={storage === "loading"}>
            <label className="builder-select" htmlFor={`${durationId}-interval`}>Interval
              <select id={`${durationId}-interval`} value={intervalSelectValue} onChange={(event) => chooseIntervalOption(event.target.value)}>
                {intervalPresets.map(({ workSeconds, restSeconds }) => (
                  <option key={`${workSeconds}-${restSeconds}`} value={`${workSeconds}-${restSeconds}`}>
                    {workSeconds} seconds on, {restSeconds} seconds off
                  </option>
                ))}
                <option value="custom">Custom</option>
              </select>
            </label>
            {intervalSelectValue === "custom" && (
              <div className="duration-fields interval-fields">
                {intervalFields.map(({ field, label, min, max }) => {
                  const id = `${durationId}-${field}`;
                  const valid = /^\d+$/.test(intervalValues[field]) && Number(intervalValues[field]) >= min && Number(intervalValues[field]) <= max;
                  return (
                    <label key={field} htmlFor={id}>{label}
                      <input id={id} type="number" inputMode="numeric" min={min} max={max} step={1} value={intervalValues[field]}
                        aria-invalid={!valid} aria-describedby={`${durationId}-interval-help`}
                        onChange={(event) => chooseIntervals({ ...intervalValues, [field]: event.target.value })} />
                    </label>
                  );
                })}
              </div>
            )}
            <p id={`${durationId}-interval-help`} className={schedule ? "workout-hint" : "workout-error"}>
              {!intervals ? `Enter whole numbers: work 1–${maxIntervalSeconds}s, rest 0–${maxIntervalSeconds}s, and 1–${maxIntervalRounds} rounds.`
                : !schedule ? `Session exceeds ${maxIntervalSessionMinutes} minutes. Shorten intervals, remove movements, or reduce rounds.`
                  : <><strong>{formatRemaining(schedule.durationMs)} total</strong> · {schedule.steps} work {schedule.steps === 1 ? "interval" : "intervals"}. No rest after the final interval.</>}
            </p>
          </fieldset> : <fieldset className="duration-controls" disabled={storage === "loading"}>
            <label className="builder-select" htmlFor={`${durationId}-length`}>Session duration
              <select id={`${durationId}-length`} value={durationSelectValue} onChange={(event) => chooseDurationOption(event.target.value)}>
                {sessionPresets.map((minutes) => (
                  <option key={minutes} value={String(minutes)}>{minutes} minutes</option>
                ))}
                <option value="custom">Custom</option>
              </select>
            </label>
            {durationSelectValue === "custom" && (
              <div className="duration-fields custom-duration-fields">
                <label htmlFor={durationId}>Minutes
                  <input id={durationId} type="number" inputMode="numeric" min={emom ? minMinutes : 0} max={maxMinutes} step={1} value={duration.minutes} aria-invalid={validDuration === undefined} aria-describedby={`${durationId}-help`} onChange={(event) => chooseDuration(event.target.value, duration.seconds)} />
                </label>
                {!emom && <label htmlFor={`${durationId}-seconds`}>Seconds
                  <input id={`${durationId}-seconds`} type="number" inputMode="numeric" min={0} max={59} step={1} value={duration.seconds} aria-invalid={validDuration === undefined} aria-describedby={`${durationId}-help`} onChange={(event) => chooseDuration(duration.minutes, event.target.value)} />
                </label>}
              </div>
            )}
            <p id={`${durationId}-help`} className={validDuration === undefined ? "workout-error" : "workout-hint"}>
              {validDuration === undefined
                ? emom ? `Enter whole minutes from ${minMinutes} to ${maxMinutes}.`
                  : `Enter a total from 1 second to ${maxMinutes} minutes, with 0–59 in the seconds field.`
                : "Open the timer, then press Start when you’re ready."}
            </p>
          </fieldset>}
          <div className="builder-actions">
            {canRun ? <Link className="button button-primary" href="/workout/run">{launchLabel} <ArrowRight size={19} aria-hidden="true" /></Link>
              : <button className="button button-primary workout-launch-disabled" type="button" disabled>{launchLabel} <ArrowRight size={19} aria-hidden="true" /></button>}
            {accountAvailable && canRun && storage === "saved" && <Link className="secondary-link" href={editingId ? `/my-workouts?from=builder&edit=${encodeURIComponent(editingId)}` : "/my-workouts?from=builder"}>
              <Bookmark size={17} aria-hidden="true" /> {editingId ? "Save changes" : "Save workout"}
            </Link>}
          </div>
        </section>

        <section className="workout-panel" aria-labelledby="pick-title">
          <div className="workout-panel-head">
            <p className="eyebrow micro">02 / Add movements</p>
            <h2 id="pick-title">Add exercises</h2>
            <p>{fixtureMode ? `Add extra movements you already know. All ${exercises.length} review candidates are available.`
              : "Add extra movements from the published catalog."}</p>
          </div>
          <div className="builder-search">
            <label htmlFor="builder-search">Search exercises</label>
            <div className="builder-search-field">
              <Search size={18} aria-hidden="true" />
              <input id="builder-search" type="search" value={query} maxLength={100} onChange={(event) => setQuery(event.target.value)} placeholder="Try “swing” or “RDL”" />
            </div>
          </div>
          <p className="micro builder-result-summary" role="status">{results.length} of {exercises.length} exercises</p>
          {results.length ? (
            <ul className="picker-list" role="list">
              {results.map((exercise) => {
                const added = selectedIds.has(exercise.id);
                return (
                  <li key={exercise.id}>
                    <div className="picker-name">
                      <Link href={`/exercises/${exercise.slug}`}>{exercise.name}</Link>
                      <span>{exercise.category}</span>
                    </div>
                    <button
                      type="button"
                      className="workout-control picker-add"
                      aria-label={added ? `${exercise.name} already added` : `Add ${exercise.name}`}
                      aria-disabled={added || storage === "loading"}
                      onClick={() => { if (!added && storage !== "loading") add(exercise); }}
                    >
                      {added ? <Check size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
                      {added ? "Added" : "Add"}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : <p className="workout-empty">{exercises.length ? "No matches. Try a different name, alias, or tag." : "No published exercises are available yet."}</p>}
          <a className="secondary-link workout-order-jump" href="#order-title">Back to workout order <ArrowUp size={16} aria-hidden="true" /></a>
        </section>

      </div>
    </>
  );
}
