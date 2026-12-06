import { CatalogUnavailableError, isCatalogUnavailable, type CatalogConfig } from "./catalog-source-config.ts";
import { bodyLabels, goalLabels, sportLabels } from "./exercise-filters.ts";
import type { BodyFocus, Exercise, ExerciseSource, ExerciseSummary, MovementPattern, SourceCategory, SportContext, TrainingGoal } from "./exercise-types";

type SupabaseConfig = Extract<CatalogConfig, { mode: "supabase" }>;
type JsonRecord = Record<string, unknown>;

const categories = new Set<SourceCategory>([
  "Lower body", "Upper body", "Core & stability", "Full body & conditioning",
  "Athletic & lateral movement", "Grip, strength & accessories",
]);
const patterns = new Set<MovementPattern>(["hinge", "squat", "pull", "push", "carry", "lunge", "brace", "other"]);
const selection = "id,slug,name,summary,difficulty,movement_pattern,publication_status,catalog_exercise_facets(catalog_facets(kind,facet_key,label))";

function isRecord(value: unknown): value is JsonRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new CatalogUnavailableError("The Supabase catalog returned an unexpected response.");
}

function decodeExercise(row: unknown): Exercise {
  if (!isRecord(row) || typeof row.id !== "number" || !Number.isSafeInteger(row.id) || row.id < 1
    || typeof row.slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug)
    || typeof row.name !== "string" || !row.name.trim() || typeof row.summary !== "string" || !row.summary.trim()
    || !patterns.has(row.movement_pattern as MovementPattern) || row.publication_status !== "published"
    || (row.difficulty !== null && row.difficulty !== "Beginner" && row.difficulty !== "Intermediate")
    || !Array.isArray(row.catalog_exercise_facets)) invalidResponse();

  const facets = row.catalog_exercise_facets.map((link: unknown) => {
    if (!isRecord(link) || !isRecord(link.catalog_facets)) invalidResponse();
    const { kind, facet_key: key, label } = link.catalog_facets;
    if (typeof kind !== "string" || typeof key !== "string" || typeof label !== "string") invalidResponse();
    return { kind, key, label };
  });
  const ofKind = (kind: string) => facets.filter((facet) => facet.kind === kind);
  const labels = (kind: string) => ofKind(kind).map(({ label }) => label);
  const keys = <T extends string>(kind: string, known: Record<T, string>) => ofKind(kind)
    .map(({ key }) => key).filter((key): key is T => Object.hasOwn(known, key));
  const exerciseCategories = labels("category");
  if (exerciseCategories.length !== 1 || !categories.has(exerciseCategories[0] as SourceCategory)) invalidResponse();

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    summary: row.summary,
    level: row.difficulty ?? undefined,
    pattern: row.movement_pattern as MovementPattern,
    aliases: labels("alias"),
    category: exerciseCategories[0] as SourceCategory,
    bodyFocus: keys<BodyFocus>("body_focus", bodyLabels),
    goals: keys<TrainingGoal>("training_goal", goalLabels),
    sports: keys<SportContext>("activity", sportLabels),
    primaryMuscles: labels("primary_muscle"),
    secondaryMuscles: labels("secondary_muscle"),
    movementTags: labels("movement_tag"),
    activityTags: labels("activity"),
    searchTags: facets.map(({ label }) => label),
    cues: typeof row.cues === "string" && row.cues.trim() ? row.cues : undefined,
  };
}

function summaryFor({ cues: _cues, primaryMuscles: _primary, secondaryMuscles: _secondary,
  movementTags: _movement, activityTags: _activity, reviewCandidate: _candidate, ...summary }: Exercise): ExerciseSummary {
  return summary;
}

export function createSupabaseExerciseSource(config: SupabaseConfig, request: typeof fetch = fetch): ExerciseSource {
  async function getRows(filters: URLSearchParams) {
    const url = new URL("/rest/v1/catalog_exercises", config.url);
    url.search = filters.toString();
    try {
      const response = await request(url, {
        headers: { apikey: config.publishableKey, accept: "application/json" },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new CatalogUnavailableError(`Supabase catalog read failed (HTTP ${response.status}).`);
      const rows: unknown = await response.json();
      if (!Array.isArray(rows)) invalidResponse();
      return rows.map(decodeExercise);
    } catch (error) {
      if (isCatalogUnavailable(error)) throw error;
      const detail = error instanceof Error
        ? (error.cause instanceof Error ? `${error.message} (${error.cause.message})` : error.message)
        : "unknown error";
      throw new CatalogUnavailableError(`The Supabase catalog could not be reached or decoded: ${detail}`);
    }
  }

  return {
    mode: "supabase",
    async list() {
      const summaries: ExerciseSummary[] = [];
      let after = 0;
      while (true) {
        const rows = await getRows(new URLSearchParams({
          select: selection, publication_status: "eq.published", order: "id.asc", id: `gt.${after}`, limit: "100",
        }));
        if (!rows.length) return summaries;
        // Continue even after a short page: the API can impose a smaller server row limit.
        for (const row of rows) {
          if (row.id <= after) invalidResponse();
          summaries.push(summaryFor(row));
          after = row.id;
        }
      }
    },
    async find(slug) {
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) return undefined;
      const rows = await getRows(new URLSearchParams({
        select: `${selection},cues`, publication_status: "eq.published", slug: `eq.${slug}`, limit: "1",
      }));
      if (rows.some((row) => row.slug !== slug || !row.cues) || rows.length > 1) invalidResponse();
      return rows[0];
    },
  };
}
