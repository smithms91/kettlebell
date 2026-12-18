import assert from "node:assert/strict";
import test from "node:test";
import { readPremadeFavoriteCounts } from "../src/workout/favorite-counts.ts";

test("pre-made counts keep a slug and a number", () => {
  const counts = readPremadeFavoriteCounts([
    { slug: "the-foundation", count: 2 },
    { slug: "fairway-strength", count: "12" },
    { slug: "Not A Slug", count: 4 },
    { slug: "the-crucible", count: -1 },
    { slug: "midline-steady", count: 1.5 },
    { owner_id: "83fae452-cc92-467c-8a56-20481a113c3a", slug: "lower-body-builder", count: 3 },
  ]);
  assert.deepEqual([...counts], [
    ["the-foundation", 2],
    ["fairway-strength", 12],
    ["lower-body-builder", 3],
  ]);
  assert.equal(readPremadeFavoriteCounts({ slug: "the-foundation", count: 2 }).size, 0);
});
