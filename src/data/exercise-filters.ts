import type { BodyFocus, ExerciseReviewRow, ExerciseSummary, SportContext, TrainingGoal } from "./exercise-types";

export const bodyLabels = {
  "lower-body": "Lower body",
  "upper-body": "Upper body",
  core: "Core",
  "full-body": "Full body",
} satisfies Record<BodyFocus, string>;

export const goalLabels = {
  strength: "Strength",
  power: "Power",
  conditioning: "Conditioning",
  grip: "Grip",
  stability: "Stability",
  mobility: "Mobility",
} satisfies Record<TrainingGoal, string>;

export const sportLabels = {
  running: "Running",
  golf: "Golf",
  hockey: "Hockey",
  skiing: "Skiing",
  skating: "Skating",
  climbing: "Climbing",
} satisfies Record<SportContext, string>;

export const sportNote = "Sport tags suggest a training context, not medical advice or a guarantee of better performance or injury prevention.";

export type ExerciseFilters = {
  query: string;
  body: BodyFocus[];
  goal: TrainingGoal[];
  sport: SportContext[];
};

export const pageSizeOptions = [10, 20, 50, 100] as const;
export type PageSize = (typeof pageSizeOptions)[number];
export type CatalogPaging = { page: number; pageSize: PageSize };
export type CatalogView = ExerciseFilters & CatalogPaging;

const queryLimit = 100;
export const defaultPageSize: PageSize = 20;
export const emptyFilters: ExerciseFilters = { query: "", body: [], goal: [], sport: [] };
export const emptyCatalogView: CatalogView = { ...emptyFilters, page: 1, pageSize: defaultPageSize };

function selectValues<T extends string>(labels: Record<T, string>, values: readonly string[]) {
  return (Object.keys(labels) as T[]).filter((value) => values.includes(value));
}

export function filtersFromSource(source: Pick<ExerciseReviewRow, "activityTags" | "movementTags">) {
  return {
    goals: selectValues(goalLabels, source.movementTags.map((tag) => tag.toLowerCase())),
    sports: selectValues(sportLabels, source.activityTags.map((tag) => tag.toLowerCase())),
  };
}

export function readFilters(params: Pick<URLSearchParams, "get" | "getAll">): ExerciseFilters {
  return {
    query: (params.get("q") ?? "").slice(0, queryLimit),
    body: selectValues(bodyLabels, params.getAll("body")),
    goal: selectValues(goalLabels, params.getAll("goal")),
    sport: selectValues(sportLabels, params.getAll("sport")),
  };
}

export function readPaging(params: Pick<URLSearchParams, "get">): CatalogPaging {
  const rawSize = Number(params.get("per") ?? defaultPageSize);
  const pageSize = pageSizeOptions.includes(rawSize as PageSize) ? rawSize as PageSize : defaultPageSize;
  const rawPage = Number(params.get("page") ?? 1);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  return { page, pageSize };
}

export function readCatalogView(params: Pick<URLSearchParams, "get" | "getAll">): CatalogView {
  return { ...readFilters(params), ...readPaging(params) };
}

export function readPageFilters(params: Record<string, string | string[] | undefined>) {
  const search = new URLSearchParams();
  for (const [key, values] of Object.entries(params)) {
    if (typeof values === "string") search.set(key, values);
    else values?.forEach((value) => search.append(key, value));
  }
  return readFilters(search);
}

export function readPageCatalogView(params: Record<string, string | string[] | undefined>): CatalogView {
  const search = new URLSearchParams();
  for (const [key, values] of Object.entries(params)) {
    if (typeof values === "string") search.set(key, values);
    else values?.forEach((value) => search.append(key, value));
  }
  return readCatalogView(search);
}

export function exerciseHref(path: string, filters: ExerciseFilters, paging?: CatalogPaging) {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query.slice(0, queryLimit));
  for (const facet of ["body", "goal", "sport"] as const) {
    for (const value of filters[facet]) params.append(facet, value);
  }
  if (paging) {
    if (paging.pageSize !== defaultPageSize) params.set("per", String(paging.pageSize));
    if (paging.page > 1) params.set("page", String(paging.page));
  }
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

export function paginateExercises<T>(items: readonly T[], paging: CatalogPaging) {
  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / paging.pageSize) || 1);
  const page = Math.min(paging.page, pageCount);
  const start = total === 0 ? 0 : (page - 1) * paging.pageSize;
  const end = Math.min(start + paging.pageSize, total);
  return { items: items.slice(start, end), page, pageCount, start, end, total };
}

function normalize(value: string) {
  return value.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

function matchFacet<T>(selected: readonly T[], tags: readonly T[]) {
  return selected.length === 0 || selected.some((tag) => tags.includes(tag));
}

export function filterExercises(exercises: readonly ExerciseSummary[], filters: ExerciseFilters) {
  const terms = normalize(filters.query).split(" ").filter(Boolean);

  return exercises.filter((exercise) => {
    if (
      !matchFacet(filters.body, exercise.bodyFocus)
      || !matchFacet(filters.goal, exercise.goals)
      || !matchFacet(filters.sport, exercise.sports)
    ) return false;

    if (!terms.length) return true;
    const text = normalize([exercise.name, ...exercise.aliases, exercise.summary, exercise.category, ...exercise.searchTags].join(" "));
    return terms.every((term) => text.includes(term));
  });
}
