import { createClient } from "@supabase/supabase-js";
import "../../exercises/catalog.css";
import "../../workout/workout.css";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { readAccountConfig } from "@/auth/config";
import { ExerciseArt } from "@/components/exercise-art";
import { hasMovementPreview, MovementLoop } from "@/components/movement-loop";
import { StartSharedWorkout } from "@/components/start-shared-workout";
import { getExerciseSource } from "@/data/exercises";
import type { MovementPattern } from "@/data/exercise-types";
import { showExerciseTargets } from "@/workout/draft";
import { modeLabels } from "@/workout/mode-labels";
import { planForSavedWorkout, planForSharedSession } from "@/workout/share-run";
import { isShareToken, parseSharedItem, type SharedItem } from "@/workout/share";
import { formatElapsed, formatRemaining } from "@/workout/timer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shared workout",
  description: "A private Iron & Intent link to one workout. This is not a public profile.",
  robots: { index: false, follow: false },
};

type SharedMovement = {
  key: string;
  id?: number;
  name: string;
  target?: string;
  pattern?: MovementPattern;
  summary?: string;
  cues?: string;
};

async function loadShare(token: string): Promise<SharedItem | undefined> {
  if (!isShareToken(token)) return;
  let account;
  try {
    account = readAccountConfig(process.env);
  } catch {
    return;
  }
  if (!account) return;
  const supabase = createClient(account.url, account.key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
  const { data, error } = await supabase.rpc("read_workout_share", { p_token: token });
  if (error || data == null) return;
  return parseSharedItem(data);
}

async function movementDetails(item: SharedItem): Promise<SharedMovement[]> {
  const source = getExerciseSource();
  let listed: Awaited<ReturnType<typeof source.list>> = [];
  try {
    listed = await source.list();
  } catch { /* Names from the share still render if the catalog is down. */ }
  const byId = new Map(listed.map((exercise) => [exercise.id, exercise]));
  const byName = new Map(listed.map((exercise) => [exercise.name.toLowerCase(), exercise]));
  const seeds = item.kind === "saved_workout"
    ? item.draft.exerciseIds.map((id, index) => ({
      key: `${id}-${index}`,
      id,
      name: byId.get(id)?.name ?? "Movement",
      target: item.draft.targets[index]?.trim() || undefined,
      summary: byId.get(id),
    }))
    : item.exerciseNames.map((name, index) => ({
      key: `${index}-${name}`,
      id: byName.get(name.toLowerCase())?.id,
      name,
      target: undefined,
      summary: byName.get(name.toLowerCase()),
    }));

  return Promise.all(seeds.map(async (seed) => {
    let cues: string | undefined;
    let pattern = seed.summary?.pattern;
    let summary = seed.summary?.summary;
    let name = seed.summary?.name ?? seed.name;
    if (seed.summary) {
      try {
        const exercise = await source.find(seed.summary.slug);
        if (exercise) {
          name = exercise.name;
          pattern = exercise.pattern;
          summary = exercise.summary;
          cues = exercise.cues;
        }
      } catch { /* A missing cue should not hide the rest of the workout. */ }
    }
    return { key: seed.key, id: seed.id, name, target: seed.target, pattern, summary, cues };
  }));
}

function sessionGuide(item: SharedItem) {
  if (item.kind === "history_session") {
    const outcome = item.outcome === "completed" ? "a finished session" : "a session that ended early";
    return `This link shows ${outcome}. Read how to do each exercise, then start the same timer. You don't need an account.`;
  }
  const { draft } = item;
  if (draft.mode === "intervals") {
    const { workSeconds, restSeconds, rounds } = draft.intervals;
    const rest = restSeconds === 0 ? "Go straight into the next exercise." : `Then rest for ${restSeconds} seconds.`;
    return `Move for ${workSeconds} seconds. ${rest} Repeat that for ${rounds} ${rounds === 1 ? "round" : "rounds"}. The timer changes for you. You don't need an account.`;
  }
  if (draft.mode === "emom") {
    const minutes = draft.durationSeconds / 60;
    return `Start the next exercise at the top of every minute, for ${minutes} ${minutes === 1 ? "minute" : "minutes"}. You don't need an account.`;
  }
  return `Work at your own pace for ${formatRemaining(draft.durationSeconds * 1000)}. Rest when you need to, then keep going. You don't need an account.`;
}

function clockLine(item: SharedItem) {
  if (item.kind === "saved_workout") {
    const { draft } = item;
    if (draft.mode === "intervals") {
      return `${modeLabels.workRest} · ${draft.intervals.workSeconds}s on / ${draft.intervals.restSeconds}s off · ${draft.intervals.rounds} rounds`;
    }
    return `${draft.mode === "emom" ? modeLabels.emom : modeLabels.forTime} · ${formatRemaining(draft.durationSeconds * 1000)}`;
  }
  const mode = item.mode === "emom" ? modeLabels.emom : item.mode === "intervals" ? modeLabels.workRest : modeLabels.forTime;
  const outcome = item.outcome === "completed" ? "Complete" : "Ended early";
  return `${outcome} · ${mode} · ${formatElapsed(item.elapsedSeconds * 1000)}`;
}

function SharePreview({ id, pattern }: { id?: number; pattern?: MovementPattern }) {
  return (
    <div className="share-preview">
      {pattern && <ExerciseArt pattern={pattern} />}
      {id !== undefined && hasMovementPreview(id) && <MovementLoop movement={id} running={false} />}
      {!pattern && (id === undefined || !hasMovementPreview(id)) && <span className="micro share-preview-label">Movement</span>}
    </div>
  );
}

export default async function SharePage({ params }: { params: Promise<{ token: string }> }) {
  const item = await loadShare((await params).token);
  if (!item) notFound();
  const movements = await movementDetails(item);
  const showTargets = item.kind === "saved_workout" && showExerciseTargets(item.draft);
  const sequence = movements.map((movement) => ({
    key: movement.id ?? movement.name,
    name: movement.name,
    target: showTargets && movement.target ? movement.target : undefined,
  }));
  const plan = item.kind === "saved_workout"
    ? planForSavedWorkout(item.draft, sequence.length)
    : planForSharedSession(item, sequence.length);

  return (
    <div className="container interior-page">
      <header className="page-intro">
        <p className="eyebrow micro">{item.kind === "saved_workout" ? "Shared workout" : "Shared session"}</p>
        <h1>{item.name}<span className="accent">.</span></h1>
        <p>{clockLine(item)}</p>
      </header>
      <p className="share-format">{sessionGuide(item)}</p>
      <StartSharedWorkout name={item.name} sequence={sequence} plan={plan} draft={item.kind === "saved_workout" ? item.draft : undefined}>
        {movements.length ? (
          <ol id="exercises" className="share-movements">
            {movements.map((movement, index) => (
              <li key={movement.key} className="share-movement">
                <SharePreview id={movement.id} pattern={movement.pattern} />
                <div>
                  <p className="micro">Exercise {String(index + 1).padStart(2, "0")}</p>
                  <h2>{movement.name}</h2>
                  {movement.target && <p className="exercise-target">{movement.target}</p>}
                  {movement.summary && <p className="share-summary">{movement.summary}</p>}
                  <p className="share-how">
                    <span className="micro">How to do it</span>
                    {movement.cues ?? "Move with control, and stop if a joint feels sharp or pinched."}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        ) : <p id="exercises">Timer only. Press Start workout when you are ready.</p>}
      </StartSharedWorkout>
    </div>
  );
}
