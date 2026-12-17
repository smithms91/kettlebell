import assert from "node:assert/strict";
import test from "node:test";
import {
  clearPendingFavorite, parsePendingFavorite, rememberPendingFavorite, samePendingFavorite, takePendingFavorite,
} from "../src/workout/pending-favorite.ts";

const workoutId = "820987e4-f48c-4a85-bb9b-0f3777140001";

function memory() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

test("a pending favorite is one saved workout or one pre-made slug", () => {
  assert.deepEqual(parsePendingFavorite({ kind: "saved", workoutId: workoutId.toUpperCase() }), {
    kind: "saved",
    workoutId,
  });
  assert.deepEqual(parsePendingFavorite(JSON.stringify({ kind: "premade", slug: "the-foundation" })), {
    kind: "premade",
    slug: "the-foundation",
  });
  assert.equal(parsePendingFavorite({ kind: "saved" }), undefined);
  assert.equal(parsePendingFavorite({ kind: "premade", slug: "The Foundation" }), undefined);
  assert.equal(samePendingFavorite(
    { kind: "premade", slug: "the-foundation" },
    { kind: "premade", slug: "the-foundation" },
  ), true);
});

test("remembering a favorite survives until the same page claims it", () => {
  const storage = memory();
  rememberPendingFavorite(storage, { kind: "saved", workoutId });
  assert.deepEqual(takePendingFavorite(storage), { kind: "saved", workoutId });
  assert.equal(takePendingFavorite(storage), undefined);
  rememberPendingFavorite(storage, { kind: "premade", slug: "the-foundation" });
  clearPendingFavorite(storage);
  assert.equal(takePendingFavorite(storage), undefined);
});
