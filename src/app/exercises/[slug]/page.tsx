import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ExerciseArt } from "@/components/exercise-art";
import { ExerciseMedia } from "@/components/exercise-media";
import { bodyLabels, exerciseHref, readPageCatalogView, sportNote } from "@/data/exercise-filters";
import { exerciseStill } from "@/data/exercise-stills";
import { isCatalogUnavailable } from "@/data/catalog-source-config";
import { getExerciseSource } from "@/data/exercises";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const loadExercise = cache(async (slug: string) => getExerciseSource().find(slug));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  try {
    const exercise = await loadExercise((await params).slug);
    return exercise ? { title: exercise.name, description: exercise.summary } : { title: "Exercise not found" };
  } catch (error) {
    if (isCatalogUnavailable(error)) return { title: "Catalog unavailable" };
    throw error;
  }
}

export default async function ExercisePage({ params, searchParams }: Props) {
  const exercise = await loadExercise((await params).slug);
  if (!exercise) notFound();

  const catalogView = readPageCatalogView(await searchParams);
  const catalogHref = exerciseHref("/exercises", catalogView, catalogView);

  return (
    <div className="container interior-page exercise-detail-page">
      <Link href={catalogHref} className="secondary-link back-link"><ArrowLeft size={17} aria-hidden="true" /> Back to exercises</Link>
      <header className="page-intro detail-intro">
        <p className="eyebrow micro">{exercise.reviewCandidate ? `Review candidate / #${exercise.id}` : exercise.category}{exercise.level ? ` / ${exercise.level}` : ""}</p>
        <h1>{exercise.name}<span className="accent">.</span></h1>
        <p>{exercise.summary ?? exercise.category}</p>
      </header>
      <div className="exercise-detail-layout">
        <div className="exercise-detail-visual">
          <ExerciseArt pattern={exercise.pattern} still={exerciseStill(exercise)} />
          <ExerciseMedia />
        </div>
        <div className="exercise-notes">
          <section aria-labelledby="cues-title">
            <h2 id="cues-title">{exercise.cues ? "How to do it" : "Movement cues"}</h2>
            <p>{exercise.cues ?? "Coaching cues are not yet available for this review candidate."}</p>
            {exercise.cues && exercise.reviewCandidate && <p className="preview-cue-note">Preview cues · pending launch review</p>}
            {exercise.reviewCandidate?.overlapping && <p className="preview-cue-note">Possible overlap with another single-leg deadlift entry; both candidates are retained for review.</p>}
          </section>
          <section aria-labelledby="muscles-title">
            <h2 id="muscles-title">Muscle focus</h2>
            <dl className="muscle-list">
              <div><dt>Primary{exercise.reviewCandidate && " · source"}</dt><dd>{exercise.primaryMuscles.join(", ") || "Not recorded"}</dd></div>
              <div><dt>Secondary{exercise.reviewCandidate && " · source"}</dt><dd>{exercise.secondaryMuscles.join(", ") || "Not recorded"}</dd></div>
            </dl>
          </section>
          <dl className="exercise-tags">
            <div><dt>Body focus</dt><dd>{exercise.bodyFocus.map((value) => bodyLabels[value]).join(" · ")}</dd></div>
            <div><dt>{exercise.reviewCandidate ? "Source category" : "Category"}</dt><dd>{exercise.category}</dd></div>
            {exercise.movementTags.length > 0 && <div><dt>Movement tags</dt><dd>{exercise.movementTags.join(" · ")}</dd></div>}
            {exercise.activityTags.length > 0 && (
              <div>
                <dt>Sport context</dt>
                <dd>{exercise.activityTags.join(" · ")}<p className="filter-help">{sportNote}</p></dd>
              </div>
            )}
          </dl>
        </div>
      </div>
    </div>
  );
}
