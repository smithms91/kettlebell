"use client";

import { ChevronDown, ChevronLeft, ChevronRight, Search, SearchX, SlidersHorizontal, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  bodyLabels, favoriteCountLabel, favoriteSortLabels, filterWorkouts, goalLabels, paginateExercises, readWorkoutView, sourceLabels, sportLabels, sportNote,
  workoutHref, type FavoriteSort, type WorkoutCatalogView, type WorkoutFilters, type WorkoutHit, type WorkoutSource,
} from "@/data/workout-filters";
import { pageSizeOptions, type PageSize } from "@/data/exercise-filters";
import type { BodyFocus, SportContext, TrainingGoal } from "@/data/exercise-types";
import type { WorkoutFocus, WorkoutSummary } from "@/data/workout-types";
import { WorkoutCard } from "./workout-card";

const filtersChanged = "workout-filters-changed";

function subscribe(onChange: () => void) {
  window.addEventListener(filtersChanged, onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener(filtersChanged, onChange);
    window.removeEventListener("popstate", onChange);
  };
}

function snapshot() {
  return window.location.search.slice(1);
}

function Facet<T extends string>({ name, label, options, selected, onChange, children }: {
  name: string;
  label: string;
  options: Record<T, string>;
  selected: readonly T[];
  onChange: (selection: T[]) => void;
  children?: ReactNode;
}) {
  return (
    <fieldset className="catalog-facet" aria-describedby={children ? `${name}-note` : undefined}>
      <legend>{label}</legend>
      <div className="facet-options">
        {(Object.keys(options) as T[]).map((value) => (
          <label key={value} className="filter-choice">
            <input
              type="checkbox"
              name={name}
              value={value}
              checked={selected.includes(value)}
              onChange={(event) => onChange(event.target.checked ? [...selected, value] : selected.filter((item) => item !== value))}
            />
            {options[value]}
          </label>
        ))}
      </div>
      {children && <p className="filter-help" id={`${name}-note`}>{children}</p>}
    </fieldset>
  );
}

function asCard(hit: WorkoutHit): WorkoutSummary {
  return {
    slug: hit.key,
    title: hit.title,
    summary: hit.summary,
    minutes: hit.minutes,
    level: "Beginner",
    focus: hit.focus as WorkoutFocus,
    equipment: "One kettlebell",
    format: hit.source === "premade" ? "Pre-made" : "User created",
    timer: { mode: "emom" },
    movementCount: 0,
  };
}

export function WorkoutBrowser({ workouts }: { workouts: readonly WorkoutHit[] }) {
  const search = useSearchParams();
  const searchSnapshot = useSyncExternalStore(subscribe, snapshot, () => search.toString());
  useEffect(() => {
    window.dispatchEvent(new Event(filtersChanged));
  }, [search]);
  const view = readWorkoutView(new URLSearchParams(searchSnapshot));
  const { query, source, body, goal, sport, favorites, page, pageSize } = view;
  const filters: WorkoutFilters = { query, source, body, goal, sport, favorites };
  const results = filterWorkouts(workouts, filters);
  const paged = paginateExercises(results, { page, pageSize });
  const activeFacetCount = source.length + body.length + goal.length + sport.length + favorites.length;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const resultTitle = useRef<HTMLHeadingElement>(null);

  function update(next: WorkoutCatalogView) {
    window.history.replaceState(null, "", workoutHref(next, next));
    window.dispatchEvent(new Event(filtersChanged));
  }

  function updateFilters(next: WorkoutFilters) {
    update({ ...next, page: 1, pageSize });
  }

  function clear() {
    update({ query: "", source: [], body: [], goal: [], sport: [], favorites: [], page: 1, pageSize });
    searchInput.current?.focus();
  }

  function setPage(nextPage: number) {
    update({ ...filters, page: nextPage, pageSize });
    resultTitle.current?.focus();
  }

  const rangeLabel = paged.total === 0
    ? `0 of ${workouts.length} workouts`
    : `Showing ${paged.start + 1}–${paged.end} of ${paged.total} matches · ${workouts.length} total`;

  return (
    <form action="/workouts" method="get" className="catalog-browser workout-catalog" onSubmit={(event) => {
      event.preventDefault();
      resultTitle.current?.focus();
    }}>
      <div className="catalog-tools">
      <div className="catalog-search">
        <label htmlFor="workout-search" className="catalog-search-label">Search workouts</label>
        <div className="search-control">
          <Search size={20} aria-hidden="true" />
          <input
            ref={searchInput}
            id="workout-search"
            name="q"
            type="search"
            placeholder="Try “legs” or “golf”"
            value={query}
            maxLength={100}
            onChange={(event) => updateFilters({ ...filters, query: event.target.value })}
          />
          <button type="submit" className="search-submit">Search</button>
        </div>
      </div>
        <section className="catalog-controls" aria-label="Filters" data-open={filtersOpen}>
          <div className="filter-heading">
            <h2 className="desktop-filter-title"><SlidersHorizontal size={17} aria-hidden="true" /> Filters</h2>
            <button type="button" className="mobile-filter-toggle" aria-expanded={filtersOpen} aria-controls="workout-facets" onClick={() => setFiltersOpen(!filtersOpen)}>
              <SlidersHorizontal size={17} aria-hidden="true" /> Filters{activeFacetCount > 0 ? ` (${activeFacetCount})` : ""} <ChevronDown size={16} aria-hidden="true" />
            </button>
            <button type="button" className="catalog-reset" onClick={clear}><X size={15} aria-hidden="true" /> Reset</button>
          </div>
          <div id="workout-facets" className="facet-panel">
            <Facet<WorkoutSource> name="source" label="Workout source" options={sourceLabels} selected={source} onChange={(next) => updateFilters({ ...filters, source: next })} />
            <Facet<FavoriteSort> name="favorites" label="Favorites" options={favoriteSortLabels} selected={favorites} onChange={(next) => updateFilters({ ...filters, favorites: next })}>
              Puts pre-made workouts with the most favorites first. The number on each pre-made card is how many people favorited it.
            </Facet>
            <Facet<BodyFocus> name="body" label="Body focus" options={bodyLabels} selected={body} onChange={(next) => updateFilters({ ...filters, body: next })} />
            <Facet<TrainingGoal> name="goal" label="Training goal" options={goalLabels} selected={goal} onChange={(next) => updateFilters({ ...filters, goal: next })} />
            <Facet<SportContext> name="sport" label="Sport context" options={sportLabels} selected={sport} onChange={(next) => updateFilters({ ...filters, sport: next })}>
              {sportNote}
            </Facet>
          </div>
        </section>
      </div>
      <div className="catalog-layout">
        <section className="catalog-results" aria-labelledby="workout-result-title">
          <div className="index-bar catalog-result-bar">
            <h2 id="workout-result-title" className="micro" ref={resultTitle} tabIndex={-1}>Workouts</h2>
            <div className="catalog-result-meta">
              <label className="page-size-control micro">
                Show
                <select
                  name="per"
                  value={pageSize}
                  aria-label="Results per page"
                  onChange={(event) => update({ ...filters, page: 1, pageSize: Number(event.target.value) as PageSize })}
                >
                  {pageSizeOptions.map((size) => <option key={size} value={size}>{size}</option>)}
                </select>
              </label>
              <span className="micro catalog-result-count" role="status">{rangeLabel}</span>
            </div>
          </div>
          {paged.total ? (
            <>
              <div className="workout-grid">
                {paged.items.map((workout, index) => (
                  <WorkoutCard
                    key={workout.key}
                    workout={asCard(workout)}
                    index={paged.start + index}
                    href={workout.href}
                    levelLabel={workout.levelLabel}
                    authorName={workout.authorName}
                    authorHref={workout.authorHref}
                    formatLabel={workout.formatLabel}
                    movements={workout.movements}
                    favoriteLabel={typeof workout.favoriteCount === "number" ? favoriteCountLabel(workout.favoriteCount) : undefined}
                  />
                ))}
              </div>
              {paged.pageCount > 1 && (
                <nav className="catalog-pagination" aria-label="Workout results pages">
                  <button type="button" className="workout-control" disabled={paged.page <= 1} onClick={() => setPage(paged.page - 1)}>
                    <ChevronLeft size={16} aria-hidden="true" /> Previous
                  </button>
                  <p className="micro" aria-live="polite">Page {paged.page} of {paged.pageCount}</p>
                  <button type="button" className="workout-control" disabled={paged.page >= paged.pageCount} onClick={() => setPage(paged.page + 1)}>
                    Next <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </nav>
              )}
            </>
          ) : (
            <div className="catalog-empty">
              <SearchX size={30} aria-hidden="true" />
              <h3>No matching workouts</h3>
              <p>Try a shorter search, or clear a filter. Pre-made workouts and workouts people have saved both live here.</p>
              <button type="button" className="button button-primary" onClick={clear}>Reset search and filters</button>
            </div>
          )}
        </section>
      </div>
    </form>
  );
}
