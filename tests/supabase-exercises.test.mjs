import assert from "node:assert/strict";
import test from "node:test";
import { CatalogUnavailableError, readCatalogConfig } from "../src/data/catalog-source-config.ts";
import { createSupabaseExerciseSource } from "../src/data/supabase-exercises.ts";

const config = readCatalogConfig({
  NODE_ENV: "production",
  CATALOG_SOURCE: "supabase",
  SUPABASE_URL: "https://example.test",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fake_for_test",
});

function row(id, slug) {
  const facets = [
    { kind: "category", facet_key: "lower body", label: "Lower body" },
    { kind: "body_focus", facet_key: "lower-body", label: "lower-body" },
    { kind: "alias", facet_key: "kb movement", label: "KB movement" },
    { kind: "activity", facet_key: "skiing", label: "Skiing" },
  ];
  return {
    id, slug, name: "Synthetic movement", summary: "Synthetic fixture",
    difficulty: null, movement_pattern: "squat", publication_status: "published",
    catalog_exercise_facets: facets.map((catalog_facets) => ({ catalog_facets })),
  };
}

test("configuration only uses fixtures in unconfigured dev or explicit fixture preview", () => {
  assert.deepEqual(readCatalogConfig({ NODE_ENV: "development" }), { mode: "fixtures" });
  assert.deepEqual(readCatalogConfig({ NODE_ENV: "production", CATALOG_SOURCE: "fixtures" }), { mode: "fixtures" });
  for (const env of [
    { NODE_ENV: "production" },
    { NODE_ENV: "development", CATALOG_SOURCE: "" },
    { SUPABASE_URL: "https://example.test" },
    { CATALOG_SOURCE: "fixtures", SUPABASE_URL: "https://example.test" },
    { CATALOG_SOURCE: "supabase", SUPABASE_URL: "https://example.test", SUPABASE_PUBLISHABLE_KEY: "sb_secret_fake" },
    { CATALOG_SOURCE: "supabase", SUPABASE_URL: "http://example.test", SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fake" },
  ]) assert.throws(() => readCatalogConfig(env), CatalogUnavailableError);
});

test("paginates through short pages and only sends a publishable API key and published predicate", async () => {
  const sent = [];
  const data = createSupabaseExerciseSource(config, async (url, init) => {
    sent.push(url.searchParams.get("id"));
    assert.equal(url.pathname, "/rest/v1/catalog_exercises");
    assert.equal(url.searchParams.get("publication_status"), "eq.published");
    assert.equal(init.headers.apikey, config.publishableKey);
    assert.equal(init.headers.Authorization, undefined);
    assert.equal(init.cache, "no-store");
    assert.equal(init.redirect, "error");
    return Response.json(sent.length === 1 ? [row(3, "third")] : sent.length === 2 ? [row(60, "last")] : []);
  });
  const published = await data.list();
  assert.deepEqual(sent, ["gt.0", "gt.3", "gt.60"]);
  assert.deepEqual(published.map(({ id }) => id), [3, 60]);
  assert.deepEqual(published[0].aliases, ["KB movement"]);
  assert.deepEqual(published[0].sports, ["skiing"]);
  assert.equal(published[0].cues, undefined);
});

test("only a successful empty read means unavailable slug, never an API failure or draft row", async () => {
  const hidden = createSupabaseExerciseSource(config, async () => Response.json([]));
  assert.equal(await hidden.find("not-published"), undefined);
  assert.deepEqual(await hidden.list(), []);
  const detail = createSupabaseExerciseSource(config, async () => Response.json([{ ...row(1, "slug"), cues: "Synthetic cue" }]));
  assert.equal((await detail.find("slug")).cues, "Synthetic cue");

  for (const request of [
    async () => new Response("private response", { status: 503 }),
    async () => Response.json([{ ...row(1, "slug"), publication_status: "candidate" }]),
    async () => Response.json({ message: "not an array" }),
    async () => { throw new Error("raw network error"); },
  ]) {
    const failing = createSupabaseExerciseSource(config, request);
    await assert.rejects(() => failing.find("slug"), CatalogUnavailableError);
    await assert.rejects(() => failing.list(), CatalogUnavailableError);
  }
});
