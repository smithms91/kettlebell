import { ArrowUpRight, Clock3 } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { WorkoutSummary } from "@/data/workout-types";
import { capCardMovements } from "@/workout/card-movements";

const artwork = {
  "Full body": {
    className: "art-foundation",
    shapes: <><circle cx="308" cy="69" r="44"/><circle cx="308" cy="69" r="62"/><circle cx="308" cy="69" r="82"/><path d="M308 0v138M208 69h196"/></>,
  },
  "Lower body": {
    className: "art-builder",
    shapes: <><path d="m308-10 105 145H203z"/><path d="m308 15 85 120H223z"/><path d="m308 41 65 94H243z"/><path d="m308 66 44 69h-88z"/></>,
  },
  Conditioning: {
    className: "art-minute",
    shapes: <><path d="m224 10 54 116m-27-116 54 116m-27-116 54 116m-27-116 54 116m-27-116 54 116"/><path d="M221 69h173M245 28h104M267 110h104"/></>,
  },
  Core: {
    className: "art-core",
    shapes: <><ellipse cx="308" cy="69" rx="78" ry="34"/><ellipse cx="308" cy="69" rx="52" ry="22"/><path d="M230 69h156M308 35v68"/></>,
  },
  Golf: {
    className: "art-golf",
    shapes: <><path d="M250 110c40-70 90-70 130 0"/><path d="M270 95c28-48 62-48 90 0"/><path d="m308 28 54 92H254z"/></>,
  },
} satisfies Record<WorkoutSummary["focus"], { className: string; shapes: ReactNode }>;

export function WorkoutCard({ workout, index, href, levelLabel, authorName, authorHref, formatLabel, movements, favoriteLabel }: {
  workout: WorkoutSummary;
  index: number;
  href?: string;
  levelLabel?: string;
  authorName?: string;
  authorHref?: string;
  formatLabel?: string;
  movements?: readonly { name: string; target: string }[];
  favoriteLabel?: string;
}) {
  const art = artwork[workout.focus];
  const level = levelLabel === "" ? undefined : (levelLabel ?? workout.level);
  const summary = workout.summary.trim();
  const capped = movements ? capCardMovements(movements) : undefined;
  return (
    <article className={`workout-card ${art.className}`}>
      <div className="card-art">
        <span className="card-index" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
        <span className="card-focus micro">{workout.focus}</span>
        <svg aria-hidden="true" viewBox="0 0 400 138" preserveAspectRatio="xMaxYMid slice" fill="none" stroke="currentColor">
          {art.shapes}
        </svg>
      </div>
      <div className="card-content">
        <p className="card-meta">
          <Clock3 size={15} aria-hidden="true" /> {workout.minutes} min
          {level && <><span aria-hidden="true">/</span> {level}</>}
          {favoriteLabel && <><span aria-hidden="true">/</span> {favoriteLabel}</>}
        </p>
        <h3><Link href={href ?? `/workouts/${workout.slug}`}>{workout.title}<ArrowUpRight size={20} aria-hidden="true" /></Link></h3>
        {capped ? (
          <div className="card-description">
            {authorName && authorHref && <p>By <Link href={authorHref} className="card-author">{authorName}</Link></p>}
            {summary && <p className="card-summary">{summary}</p>}
            {formatLabel && <p className="card-format">{formatLabel}</p>}
            {capped.shown.length > 0 && (
              <ul className="card-movements">
                {capped.shown.map((movement, movementIndex) => (
                  <li key={`${movement.name}-${movementIndex}`}>
                    {movement.name}{movement.target ? ` · ${movement.target}` : ""}
                  </li>
                ))}
              </ul>
            )}
            {capped.hiddenCount > 0 && (
              <p className="card-more">and {capped.hiddenCount} more {capped.hiddenCount === 1 ? "exercise" : "exercises"}</p>
            )}
          </div>
        ) : summary ? <p>{summary}</p> : null}
      </div>
    </article>
  );
}
