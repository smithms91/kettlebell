import { createClient } from "@supabase/supabase-js";
import "../../workout/workout.css";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { readAccountConfig } from "@/auth/config";
import { OpenSharedWorkout } from "@/components/open-shared-workout";
import { getExerciseSource } from "@/data/exercises";
import { modeLabels } from "@/workout/mode-labels";
import { isShareToken, parseSharedItem, type SharedItem } from "@/workout/share";
import { formatElapsed, formatRemaining } from "@/workout/timer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shared workout",
  description: "A private Iron & Intent link to one workout. This is not a public profile.",
  robots: { index: false, follow: false },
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

function timerLine(item: SharedItem) {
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

export default async function SharePage({ params }: { params: Promise<{ token: string }> }) {
  const item = await loadShare((await params).token);
  if (!item) notFound();
  const names = new Map<number, string>();
  if (item.kind === "saved_workout" && item.draft.exerciseIds.length) {
    try {
      for (const exercise of await getExerciseSource().list()) names.set(exercise.id, exercise.name);
    } catch { /* The link still shows the order when a name cannot be loaded. */ }
  }
  const movements = item.kind === "saved_workout"
    ? item.draft.exerciseIds.map((id, index) => ({
      key: `${id}-${index}`,
      name: names.get(id) ?? "Movement",
      target: item.draft.targets[index],
    }))
    : item.exerciseNames.map((name, index) => ({ key: `${index}-${name}`, name, target: "" }));

  return (
    <div className="container interior-page">
      <header className="page-intro">
        <p className="eyebrow micro">{item.kind === "saved_workout" ? "Shared workout" : "Shared session"}</p>
        <h1>{item.name}<span className="accent">.</span></h1>
        <p>Anyone with this link can view this one {item.kind === "saved_workout" ? "workout" : "session"}. It is not a public profile.</p>
      </header>
      <p>{timerLine(item)}</p>
      {movements.length ? (
        <ol className="library-list shared-movements">
          {movements.map((movement) => (
            <li key={movement.key}>
              <div><h3>{movement.name}</h3>{movement.target ? <p>{movement.target}</p> : null}</div>
            </li>
          ))}
        </ol>
      ) : <p>Timer only.</p>}
      <div className="library-actions">
        {item.kind === "saved_workout" && <OpenSharedWorkout name={item.name} draft={item.draft} />}
        <Link href="/workouts" className="secondary-link">Sample workouts</Link>
      </div>
    </div>
  );
}
