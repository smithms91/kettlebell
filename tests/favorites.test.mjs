import assert from "node:assert/strict";
import test from "node:test";
import { defaultDraft } from "../src/workout/draft.ts";
import {
  maxFavorites, parseFavorite, parseFavoriteList, parseFavoriteRequest, premadeDetail,
} from "../src/workout/favorites.ts";
import { quickRepeatFromSaved, readQuickRepeat, writeQuickRepeat } from "../src/workout/quick-repeat.ts";

const favoriteId = "11111111-1111-4111-8111-111111111111";
const workoutId = "820987e4-f48c-4a85-bb9b-0f3777140001";
const createdAt = "2026-12-15T18:00:00Z";
const draft = {
  ...defaultDraft,
  mode: "countdown",
  durationSeconds: 90,
  exerciseIds: [5, 44],
  targets: ["8 reps", "6 reps per side"],
};

test("a favorite points at a saved workout or a pre-made workout", () => {
  assert.deepEqual(parseFavoriteRequest({ id: favoriteId, kind: "saved", workoutId }), {
    id: favoriteId, kind: "saved", workoutId,
  });
  assert.deepEqual(parseFavoriteRequest({ id: favoriteId.toUpperCase(), kind: "premade", slug: "the-foundation" }), {
    id: favoriteId, kind: "premade", slug: "the-foundation",
  });
  assert.equal(parseFavoriteRequest({ id: favoriteId, kind: "saved", workoutId, sets: 3, bellWeight: 24 })?.kind, "saved");
  assert.equal("sets" in (parseFavoriteRequest({ id: favoriteId, kind: "saved", workoutId }) ?? {}), false);
  for (const value of [
    { id: "bad", kind: "saved", workoutId },
    { id: favoriteId, kind: "saved" },
    { id: favoriteId, kind: "premade", slug: "The Foundation" },
    { id: favoriteId, kind: "premade", slug: "../admin" },
    { id: favoriteId, kind: "community", slug: "the-foundation" },
    { id: favoriteId, kind: "premade", slug: "the-foundation", workoutId },
  ]) {
    if (value.kind === "premade" && value.slug === "the-foundation" && value.workoutId) {
      assert.deepEqual(parseFavoriteRequest(value), { id: favoriteId, kind: "premade", slug: "the-foundation" });
      continue;
    }
    assert.equal(parseFavoriteRequest(value), undefined);
  }
  assert.equal(maxFavorites, 100);
});

test("favorite payloads keep exercises and reps and drop sets or bell weight", () => {
  const workout = { id: workoutId, name: "Lower body A", draft, createdAt, isPublic: false };
  const favorite = parseFavorite({
    id: favoriteId,
    kind: "saved",
    createdAt,
    workout: { ...workout, draft: { ...draft, sets: 4, bellWeight: 16 } },
  });
  assert.equal(favorite?.kind, "saved");
  if (favorite?.kind !== "saved") return;
  assert.deepEqual(favorite.workout.draft, draft);
  assert.equal("sets" in favorite.workout, false);
  assert.equal("bellWeight" in favorite.workout.draft, false);
  assert.equal(parseFavorite({ id: favoriteId, kind: "premade", createdAt, slug: "the-foundation", title: "The Foundation", detail: "About 20 min · 3 rounds", available: true, sets: 3 })?.kind, "premade");
  assert.equal(parseFavoriteList([
    { id: favoriteId, kind: "premade", createdAt, slug: "not a slug", title: "Nope" },
    { id: favoriteId, kind: "premade", createdAt, slug: "the-foundation", title: "The Foundation", available: true },
  ])?.length, 1);
});

test("pre-made favorites describe time and format, not sets or bell weight", () => {
  assert.equal(premadeDetail({ minutes: 20, format: "3 rounds", timer: { mode: "stopwatch" } }), "About 20 min · 3 rounds");
  assert.equal(premadeDetail({ minutes: 12, format: "12-minute EMOM", timer: { mode: "emom" } }), "12 min · 12-minute EMOM");
});

test("quick repeat restores the saved exercises and reps for one more start", () => {
  const saved = { name: "Lower body A", draft: { ...draft, sets: 5, bellWeight: 20 } };
  const memory = new Map();
  const storage = {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, value),
  };
  writeQuickRepeat(storage, quickRepeatFromSaved(saved));
  const repeat = readQuickRepeat(storage);
  assert.equal(repeat?.name, "Lower body A");
  assert.deepEqual(repeat?.draft, draft);
  assert.equal("sets" in (repeat?.draft ?? {}), false);
  assert.equal("bellWeight" in (repeat?.draft ?? {}), false);
  memory.set("iron-intent.quick-repeat", "{");
  assert.equal(readQuickRepeat(storage), undefined);
});
