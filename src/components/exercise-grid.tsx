"use client";

import { ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, Search, SearchX, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  bodyLabels, emptyCatalogView, exerciseHref, filterExercises, goalLabels, pageSizeOptions,
  paginateExercises, readCatalogView, sportLabels, sportNote, type CatalogView, type ExerciseFilters, type PageSize,
} from "@/data/exercise-filters";
import { exerciseStill } from "@/data/exercise-stills";
import type { ExerciseSummary } from "@/data/exercise-types";
import { ExerciseArt } from "./exercise-art";

const filtersChanged = "catalog-filters-changed";

function subscribeToFilters(onChange: () => void) {
  window.addEventListener(filtersChanged, onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener(filtersChanged, onChange);
    window.removeEventListener("popstate", onChange);
  };
}

function getFilterSnapshot() {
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

export function ExerciseGrid({ exercises }: { exercises: readonly ExerciseSummary[] }) {
  const search = useSearchParams();
  // Next's navigation update is transitional. Read history synchronously for
  // controlled inputs so a rapid sequence of keystrokes can't drop characters.
  const searchSnapshot = useSyncExternalStore(subscribeToFilters, getFilterSnapshot, () => search.toString());
  useEffect(() => {
    // Soft links can commit a new location without firing popstate.
    window.dispatchEvent(new Event(filtersChanged));
  }, [search]);
  const view = readCatalogView(new URLSearchParams(searchSnapshot));
  const { query, body, goal, sport, page, pageSize } = view;
  const filters: ExerciseFilters = { query, body, goal, sport };
  const results = filterExercises(exercises, filters);
  const paged = paginateExercises(results, { page, pageSize });
  const activeFacetCount = body.length + goal.length + sport.length;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const resultTitle = useRef<HTMLHeadingElement>(null);

  function update(next: CatalogView) {
    window.history.replaceState(null, "", exerciseHref("/exercises", next, next));
    window.dispatchEvent(new Event(filtersChanged));
  }

  function updateFilters(next: ExerciseFilters) {
    update({ ...next, page: 1, pageSize });
  }

  function clear() {
    update({ ...emptyCatalogView, pageSize });
    searchInput.current?.focus();
  }

  function setPageSize(nextSize: PageSize) {
    update({ ...filters, page: 1, pageSize: nextSize });
  }

  function setPage(nextPage: number) {
    update({ ...filters, page: nextPage, pageSize });
    resultTitle.current?.focus();
  }

  const rangeLabel = paged.total === 0
    ? `0 of ${exercises.length} exercises`
    : `Showing ${paged.start + 1}–${paged.end} of ${paged.total} matches · ${exercises.length} total`;

  return (
    <form action="/exercises" method="get" className="catalog-browser" onSubmit={(event) => {
      event.preventDefault();
      resultTitle.current?.focus();
    }}>
      <div className="catalog-tools">
      <div className="catalog-search">
        <label htmlFor="exercise-search" className="catalog-search-label">Search exercises</label>
        <div className="search-control">
          <Search size={20} aria-hidden="true" />
          <input
            ref={searchInput}
            id="exercise-search"
            name="q"
            type="search"
            placeholder="Try “swing” or “RDL”"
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
            <button type="button" className="mobile-filter-toggle" aria-expanded={filtersOpen} aria-controls="exercise-facets" onClick={() => setFiltersOpen(!filtersOpen)}>
              <SlidersHorizontal size={17} aria-hidden="true" /> Filters{activeFacetCount > 0 ? ` (${activeFacetCount})` : ""} <ChevronDown size={16} aria-hidden="true" />
            </button>
            <button type="button" className="catalog-reset" onClick={clear}><X size={15} aria-hidden="true" /> Reset</button>
          </div>
          <div id="exercise-facets" className="facet-panel">
            <Facet name="body" label="Body focus" options={bodyLabels} selected={body} onChange={(next) => updateFilters({ ...filters, body: next })} />
            <Facet name="goal" label="Training goal" options={goalLabels} selected={goal} onChange={(next) => updateFilters({ ...filters, goal: next })} />
            <Facet name="sport" label="Sport context" options={sportLabels} selected={sport} onChange={(next) => updateFilters({ ...filters, sport: next })}>
              {sportNote}
            </Facet>
          </div>
        </section>
      </div>
      <div className="catalog-layout">
        <section className="catalog-results" aria-labelledby="result-title">
          <div className="index-bar catalog-result-bar">
            <h2 id="result-title" className="micro" ref={resultTitle} tabIndex={-1}>Exercise index</h2>
            <div className="catalog-result-meta">
              <label className="page-size-control micro">
                Show
                <select
                  name="per"
                  value={pageSize}
                  aria-label="Results per page"
                  onChange={(event) => setPageSize(Number(event.target.value) as PageSize)}
                >
                  {pageSizeOptions.map((size) => <option key={size} value={size}>{size}</option>)}
                </select>
              </label>
              <span className="micro" role="status">{rangeLabel}</span>
            </div>
          </div>
          {paged.total ? (
            <>
              <ul className="exercise-grid" role="list">
                {paged.items.map((exercise) => (
                  <li className="exercise-tile" key={exercise.slug}>
                    <ExerciseArt pattern={exercise.pattern} still={exerciseStill(exercise)} />
                    <div className="tile-copy">
                      <p className="tile-meta micro">{exercise.level ?? "Review candidate"} <span aria-hidden="true">/</span> {exercise.pattern === "other" ? "Movement" : exercise.pattern}</p>
                      <h3>
                        <Link href={exerciseHref(`/exercises/${exercise.slug}`, filters, { page: paged.page, pageSize })}>
                          {exercise.name} <ArrowUpRight size={17} aria-hidden="true" />
                        </Link>
                      </h3>
                      <p className="tile-summary">{exercise.summary ?? exercise.category}</p>
                      <p className="tile-focus">{exercise.bodyFocus.map((value) => bodyLabels[value]).join(" · ")}</p>
                    </div>
                  </li>
                ))}
              </ul>
              {paged.pageCount > 1 && (
                <nav className="catalog-pagination" aria-label="Exercise results pages">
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
              <h3>{exercises.length ? "No matching exercises" : "No published exercises yet"}</h3>
              <p>{exercises.length ? "Try a shorter search or remove a filter to see more movements." : "Check back when the next exercises are available."}</p>
              {exercises.length > 0 && <button type="button" className="button button-primary" onClick={clear}>Reset search and filters</button>}
            </div>
          )}
        </section>
      </div>
    </form>
  );
}
