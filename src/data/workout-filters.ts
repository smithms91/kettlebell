import {
  bodyLabels, defaultPageSize, goalLabels, pageSizeOptions, paginateExercises, sportLabels, sportNote,
  type CatalogPaging, type PageSize,
} from "./exercise-filters.ts";
import type { BodyFocus, SportContext, TrainingGoal } from "./exercise-types";
import type { Workout, WorkoutFocus } from "./workout-types";
import { profilePath } from "../auth/public-id.ts";
import type { CommunityWorkout } from "../workout/community-workouts";
import { modeLabels } from "../workout/mode-labels.ts";

export { bodyLabels, goalLabels, paginateExercises, sportLabels, sportNote };
export type { PageSize };

export const sourceLabels = {
  premade: "Pre-made",
  member: "User created",
} as const;

export const favoriteSortLabels = {
  most: "Most favorited",
} as const;

export type WorkoutSource = keyof typeof sourceLabels;
export type FavoriteSort = keyof typeof favoriteSortLabels;

export type WorkoutFilters = {
  query: string;
  source: WorkoutSource[];
  body: BodyFocus[];
  goal: TrainingGoal[];
  sport: SportContext[];
  favorites: FavoriteSort[];
};

export type WorkoutCatalogView = WorkoutFilters & CatalogPaging;

export type WorkoutHit = {
  key: string;
  href: string;
  title: string;
  summary: string;
  minutes: number;
  levelLabel: string;
  focus: WorkoutFocus;
  source: WorkoutSource;
  body: BodyFocus[];
  goals: TrainingGoal[];
  sports: SportContext[];
  search: string;
  authorName?: string;
  authorHref?: string;
  formatLabel?: string;
  movements?: readonly { name: string; target: string }[];
  favoriteCount?: number;
};

export function favoriteCountLabel(count: number) {
  const shown = new Intl.NumberFormat("en-US").format(count);
  return count === 1 ? "1 favorite" : `${shown} favorites`;
}

const queryLimit = 100;

const premadeFacets: Record<string, { body: BodyFocus[]; goals: TrainingGoal[]; sports: SportContext[]; aliases: string }> = {
  "the-foundation": { body: ["full-body"], goals: ["strength"], sports: [], aliases: "beginner hinge pull carry" },
  "lower-body-builder": { body: ["lower-body"], goals: ["strength"], sports: [], aliases: "legs quads glutes hips lower body" },
  "the-minute-club": { body: ["full-body"], goals: ["conditioning"], sports: [], aliases: "conditioning cardio emom swings" },
  "fairway-strength": { body: ["full-body", "lower-body"], goals: ["strength", "power"], sports: ["golf"], aliases: "golf hips rotation" },
  "midline-steady": { body: ["core"], goals: ["stability"], sports: [], aliases: "core abs midline" },
  "the-crucible": { body: ["full-body"], goals: ["conditioning", "power"], sports: [], aliases: "conditioning advanced swings" },
};

const focusAliases: Record<BodyFocus, string> = {
  "lower-body": "legs quads glutes hips lower body",
  "upper-body": "arms shoulders chest back upper body",
  core: "core abs midline",
  "full-body": "full body",
};

function normalize(value: string) {
  return value.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

function selectValues<T extends string>(labels: Record<T, string>, values: readonly string[]) {
  return (Object.keys(labels) as T[]).filter((value) => values.includes(value));
}

function matchFacet<T>(selected: readonly T[], tags: readonly T[]) {
  return selected.length === 0 || selected.some((tag) => tags.includes(tag));
}

export function readWorkoutView(params: Pick<URLSearchParams, "get" | "getAll">): WorkoutCatalogView {
  return {
    query: (params.get("q") ?? "").slice(0, queryLimit),
    source: selectValues(sourceLabels, params.getAll("source")),
    body: selectValues(bodyLabels, params.getAll("body")),
    goal: selectValues(goalLabels, params.getAll("goal")),
    sport: selectValues(sportLabels, params.getAll("sport")),
    favorites: selectValues(favoriteSortLabels, params.getAll("favorites")),
    ...readPaging(params),
  };
}

function readPaging(params: Pick<URLSearchParams, "get">): CatalogPaging {
  const rawSize = Number(params.get("per") ?? defaultPageSize);
  const pageSize = pageSizeOptions.includes(rawSize as PageSize) ? rawSize as PageSize : defaultPageSize;
  const rawPage = Number(params.get("page") ?? 1);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  return { page, pageSize };
}

export function readPageWorkoutView(params: Record<string, string | string[] | undefined>): WorkoutCatalogView {
  const search = new URLSearchParams();
  for (const [key, values] of Object.entries(params)) {
    if (typeof values === "string") search.set(key, values);
    else values?.forEach((value) => search.append(key, value));
  }
  return readWorkoutView(search);
}

export function workoutHref(filters: WorkoutFilters, paging?: CatalogPaging) {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query.slice(0, queryLimit));
  for (const value of filters.source) params.append("source", value);
  for (const value of filters.favorites) params.append("favorites", value);
  for (const facet of ["body", "goal", "sport"] as const) {
    for (const value of filters[facet]) params.append(facet, value);
  }
  if (paging) {
    if (paging.pageSize !== defaultPageSize) params.set("per", String(paging.pageSize));
    if (paging.page > 1) params.set("page", String(paging.page));
  }
  const query = params.toString();
  return query ? `/workouts?${query}` : "/workouts";
}

function byFavoriteCount(workouts: readonly WorkoutHit[]) {
  return workouts
    .map((workout, index) => ({ workout, index }))
    .sort((a, b) => (b.workout.favoriteCount ?? 0) - (a.workout.favoriteCount ?? 0) || a.index - b.index)
    .map(({ workout }) => workout);
}

export function filterWorkouts(workouts: readonly WorkoutHit[], filters: WorkoutFilters) {
  const terms = normalize(filters.query).split(" ").filter(Boolean);
  const matched = workouts.filter((workout) => {
    if (
      !matchFacet(filters.source, [workout.source])
      || !matchFacet(filters.body, workout.body)
      || !matchFacet(filters.goal, workout.goals)
      || !matchFacet(filters.sport, workout.sports)
    ) return false;
    if (!terms.length) return true;
    return terms.every((term) => workout.search.includes(term));
  });
  return filters.favorites.includes("most") ? byFavoriteCount(matched) : matched;
}

function cardFocus(body: readonly BodyFocus[], goals: readonly TrainingGoal[], sports: readonly SportContext[]): WorkoutFocus {
  if (sports.includes("golf")) return "Golf";
  const counts = new Map<BodyFocus, number>();
  for (const tag of body) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const lead = ranked[0]?.[0];
  if (lead === "lower-body" && ranked.length === 1) return "Lower body";
  if (lead === "core" && !body.includes("lower-body") && !body.includes("upper-body")) return "Core";
  if (goals.includes("conditioning") && lead !== "lower-body" && lead !== "core") return "Conditioning";
  return "Full body";
}

export function premadeHit(workout: Workout): WorkoutHit {
  const facets = premadeFacets[workout.slug] ?? { body: [], goals: [], sports: [], aliases: "" };
  const movementText = workout.movements.flatMap(({ exercise, target }) => [
    exercise.name, target, ...exercise.primaryMuscles, ...exercise.secondaryMuscles,
  ]).join(" ");
  return {
    key: workout.slug,
    href: `/workouts/${workout.slug}`,
    title: workout.title,
    summary: workout.summary,
    minutes: workout.minutes,
    levelLabel: workout.level,
    focus: workout.focus,
    source: "premade",
    body: facets.body,
    goals: facets.goals,
    sports: facets.sports,
    formatLabel: workout.format,
    movements: workout.movements.map((movement) => ({
      name: movement.exercise.name,
      target: movement.target,
    })),
    search: normalize([
      workout.title, workout.summary, workout.focus, workout.level, workout.format,
      facets.aliases, movementText, "pre-made", "premade",
    ].join(" ")),
  };
}

type CatalogMatch = {
  name: string;
  aliases?: readonly string[];
  bodyFocus?: readonly BodyFocus[];
  goals?: readonly TrainingGoal[];
  sports?: readonly SportContext[];
};

function memberFormat(workout: CommunityWorkout) {
  if (workout.mode === "intervals") {
    const rounds = `${workout.rounds} ${workout.rounds === 1 ? "round" : "rounds"}`;
    return `${modeLabels.workRest} · ${workout.workSeconds}s on / ${workout.restSeconds}s off · ${rounds}`;
  }
  return workout.mode === "emom" ? modeLabels.emom : modeLabels.forTime;
}

export function memberHit(workout: CommunityWorkout, catalog: ReadonlyMap<number, CatalogMatch>): WorkoutHit {
  const matches = workout.exerciseIds.map((id) => catalog.get(id)).filter((exercise): exercise is CatalogMatch => !!exercise);
  const body = [...new Set(matches.flatMap((exercise) => exercise.bodyFocus ?? []))];
  const goals = [...new Set(matches.flatMap((exercise) => exercise.goals ?? []))];
  const sports = [...new Set(matches.flatMap((exercise) => exercise.sports ?? []))];
  const names = matches.map((exercise) => exercise.name);
  const movements = workout.exerciseIds.map((id, index) => ({
    name: catalog.get(id)?.name ?? "Movement",
    target: workout.targets[index]?.trim() ?? "",
  }));
  const minutes = Math.max(1, Math.round(workout.durationSeconds / 60));
  const description = typeof workout.description === "string" ? workout.description.trim() : "";
  return {
    key: `${workout.publicId}-${workout.workoutId}`,
    href: `/workouts/member/${workout.publicId}/${workout.workoutId}`,
    title: workout.name,
    summary: description,
    minutes,
    levelLabel: "",
    formatLabel: memberFormat(workout),
    movements,
    focus: cardFocus(body, goals, sports),
    source: "member",
    body: body.length ? body : ["full-body"],
    goals,
    sports,
    authorName: workout.author ?? "Athlete",
    authorHref: profilePath(workout.publicId),
    search: normalize([
      workout.name, description, workout.author ?? "", "user created", "member",
      ...names,
      ...matches.flatMap((exercise) => exercise.aliases ?? []),
      ...body.flatMap((tag) => [bodyLabels[tag], focusAliases[tag]]),
      ...goals.map((tag) => goalLabels[tag]),
      ...sports.map((tag) => sportLabels[tag]),
      ...workout.targets,
    ].join(" ")),
  };
}
