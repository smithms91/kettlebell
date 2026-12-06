import assert from "node:assert/strict";
import test from "node:test";
import { prepareCatalogImport } from "../scripts/import-catalog.mjs";
import { exerciseReviewRows } from "../src/data/exercise-review-rows.ts";

const header = "ID,Exercise,Category,Primary muscles,Secondary muscles,Potential sport/activity tags,Movement / training tags,Keep?,Your notes";
const csv = (rows) => [header, ...rows.map((row) => [
  row.id, row.name, row.category, row.primaryMuscles.join(", "), row.secondaryMuscles.join(", "),
  row.activityTags.join(", "), row.movementTags.join("; "), row.keep, row.notes,
].map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","))].join("\r\n");

test("validates the full source and preserves IDs, legacy slugs, and draft-only provenance", () => {
  const rows = prepareCatalogImport(`\ufeff${csv([...exerciseReviewRows].reverse())}`);
  assert.equal(rows.length, 60);
  assert.equal(rows[3].slug, "kettlebell-deadlift");
  assert.equal(rows[59].id, 60);
  assert.equal(rows[4].raw.id, 5);
  assert.equal(rows[43].raw.id, 44);
  assert.notEqual(rows[4].slug, rows[43].slug);
  assert.equal(rows[0].raw.keep, "");
  assert.equal(rows[0].publication_status, undefined);
  assert.equal(rows[0].cues, undefined);
  assert.ok(rows[0].facets.some(({ kind, facet_key }) => kind === "training_goal" && facet_key === "strength"));
});

test("rejects malformed, truncated, duplicate and edited snapshot input", () => {
  assert.throws(() => prepareCatalogImport("not a CSV header"), /Unexpected review CSV header/);
  assert.throws(() => prepareCatalogImport(csv(exerciseReviewRows.slice(1))), /complete 60-row/);
  assert.throws(() => prepareCatalogImport(csv([exerciseReviewRows[1], ...exerciseReviewRows.slice(1)])), /duplicate source ID/);
  assert.throws(() => prepareCatalogImport(csv([{ ...exerciseReviewRows[0], activityTags: ["Golf", ""] }, ...exerciseReviewRows.slice(1)])), /Invalid source tag/);
  assert.throws(() => prepareCatalogImport(csv([{ ...exerciseReviewRows[0], keep: "yes" }, ...exerciseReviewRows.slice(1)])), /differs/);
});
