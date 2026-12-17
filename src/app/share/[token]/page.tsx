import { createClient } from "@supabase/supabase-js";
import "../../exercises/catalog.css";
import "../../workout/workout.css";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowRight, Clock3, Dumbbell, ListOrdered } from "lucide-react";
import Link from "next/link";
import { readAccountConfig } from "@/auth/config";
import { EditCommunityWorkout } from "@/components/edit-community-workout";
import { ExerciseArt } from "@/components/exercise-art";
import { FavoriteSaved } from "@/components/favorite-saved";
import { hasMovementPreview, MovementLoop } from "@/components/movement-loop";
import { StartSharedWorkout } from "@/components/start-shared-workout";
import { getExerciseSource } from "@/data/exercises";
import type { MovementPattern } from "@/data/exercise-types";
import { communityWorkoutFacts } from "@/workout/community-workouts";
import { showExerciseTargets } from "@/workout/draft";
import { modeLabels } from "@/workout/mode-labels";
import { planForSavedWorkout, planForSharedSession } from "@/workout/share-run";
import { isShareToken, parseSharedItem, type SharedItem } from "@/workout/share";
import { formatElapsed, formatRemaining } from "@/workout/timer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shared workout",
  description: "A private KettleClub link to one workout. This is not a public profile.",
  robots: { index: false, follow: false },
};

type SharedMovement = {
  key: string;
  id?: number;
  name: string;
  target?: string;
  pattern?: MovementPattern;
  cues?: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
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
    let name = seed.summary?.name ?? seed.name;
    let primaryMuscles: string[] = [];
    let secondaryMuscles: string[] = [];
    if (seed.summary) {
      try {
        const exercise = await source.find(seed.summary.slug);
        if (exercise) {
          name = exercise.name;
          pattern = exercise.pattern;
          cues = exercise.cues;
          primaryMuscles = [...exercise.primaryMuscles];
          secondaryMuscles = [...exercise.secondaryMuscles];
        }
      } catch { /* A missing cue should not hide the rest of the workout. */ }
    }
    return { key: seed.key, id: seed.id, name, target: seed.target, pattern, cues, primaryMuscles, secondaryMuscles };
  }));
}

function sessionGuide(item: SharedItem) {
  if (item.kind === "history_session") {
    return "Read how to do each exercise, then start the same timer. You don't need an account.";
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

function shareFacts(item: SharedItem) {
  if (item.kind === "saved_workout") {
    const { draft } = item;
    return communityWorkoutFacts({
      workoutId: "00000000-0000-4000-8000-000000000000",
      publicId: "shareworkout",
      author: null,
      name: item.name,
      description: "",
      mode: draft.mode,
      durationSeconds: draft.durationSeconds,
      exerciseIds: [...draft.exerciseIds],
      targets: [...draft.targets],
      workSeconds: draft.intervals.workSeconds,
      restSeconds: draft.intervals.restSeconds,
      rounds: draft.intervals.rounds,
      emomPace: draft.emomPace,
    });
  }
  if (item.mode === "stopwatch") {
    return {
      time: formatElapsed(item.elapsedSeconds * 1000),
      equipment: "One kettlebell" as const,
      format: item.rounds > 1 ? `${item.rounds} rounds` : modeLabels.forTime,
    };
  }
  return communityWorkoutFacts({
    workoutId: "00000000-0000-4000-8000-000000000000",
    publicId: "shareworkout",
    author: null,
    name: item.name,
    description: "",
    mode: item.mode,
    durationSeconds: item.durationSeconds,
    exerciseIds: item.exerciseNames.map((_, index) => index + 1),
    targets: item.exerciseNames.map(() => ""),
    workSeconds: item.workSeconds,
    restSeconds: item.restSeconds,
    rounds: item.rounds,
    emomPace: "reps",
  });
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
  const facts = shareFacts(item);
  const intro = item.kind === "history_session"
    ? item.outcome === "completed" ? "This is a finished session." : "This session ended early."
    : undefined;

  return (
    <div className="container interior-page detail-page">
      <header className="page-intro detail-intro">
        <p className="eyebrow micro">{item.kind === "saved_workout" ? "Shared workout" : "Shared session"}</p>
        <h1>{item.name}<span className="accent">.</span></h1>
        {intro && <p>{intro}</p>}
      </header>
      <dl className="detail-stats workout-facts">
        <div>
          <dt><Clock3 size={16} aria-hidden="true" /> Time</dt>
          <dd>{facts.time}</dd>
        </div>
        <div>
          <dt><Dumbbell size={16} aria-hidden="true" /> Equipment</dt>
          <dd>{facts.equipment}</dd>
        </div>
        <div>
          <dt><ListOrdered size={16} aria-hidden="true" /> Format</dt>
          <dd>{facts.format}</dd>
        </div>
      </dl>
      <StartSharedWorkout
        sequence={sequence}
        plan={plan}
        favorite={item.kind === "saved_workout" ? (
          <FavoriteSaved workoutId={item.id} title={item.name} activeLabel="Unfavorite" guestAction="modal" />
        ) : undefined}
      />

      <div className="detail-layout">
        <div className="guide-column">
          <section className="workout-guide" aria-labelledby="guide-title">
            <p className="eyebrow micro">Session guide</p>
            <h2 id="guide-title">How to train</h2>
            <p>{sessionGuide(item)}</p>
          </section>
          <div className="guide-actions">
            {item.kind === "saved_workout" && (
              <div className="sample-edit-end">
                <EditCommunityWorkout name={item.name} draft={item.draft} />
              </div>
            )}
            <Link className="secondary-link detail-end" href="/workouts">Browse more workouts <ArrowRight size={18} aria-hidden="true" /></Link>
          </div>
        </div>
        <section className="movement-column" aria-labelledby="movement-title">
          <div className="index-bar">
            <h2 className="micro" id="movement-title">Exercise order</h2>
            <span className="micro">{movements.length} {movements.length === 1 ? "movement" : "movements"}</span>
          </div>
          {movements.length ? (
            <ol className="exercise-list" role="list">
              {movements.map((movement, index) => (
                <li key={movement.key} className="exercise-card share-exercise">
                  <SharePreview id={movement.id} pattern={movement.pattern} />
                  <div className="share-exercise-copy">
                    <div className="exercise-top">
                      <span className="exercise-index micro" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                      <div>
                        <h3>{movement.name}</h3>
                        {showTargets && movement.target && <p className="exercise-target">{movement.target}</p>}
                      </div>
                    </div>
                    <p>{movement.cues ?? "Move with control, and stop if a joint feels sharp or pinched."}</p>
                    <dl className="muscle-list">
                      <div><dt>Primary</dt><dd>{movement.primaryMuscles.join(", ") || "Not recorded"}</dd></div>
                      <div><dt>Secondary</dt><dd>{movement.secondaryMuscles.join(", ") || "Not recorded"}</dd></div>
                    </dl>
                  </div>
                </li>
              ))}
            </ol>
          ) : <p>Timer only. Press Start workout when you are ready.</p>}
        </section>
      </div>
    </div>
  );
}
