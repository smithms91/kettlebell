import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { parse } from "csv-parse/sync";
import pg from "pg";
import { filtersFromSource } from "../src/data/exercise-filters.ts";
import { exerciseReviewRows } from "../src/data/exercise-review-rows.ts";
import { candidateInfo } from "../src/data/review-candidates.ts";
import { sampleExercises } from "../src/data/sample-exercises.ts";

const sourceDataset = "kettlebell-exercise-review-v1";
const headings = [
  "ID", "Exercise", "Category", "Primary muscles", "Secondary muscles",
  "Potential sport/activity tags", "Movement / training tags", "Keep?", "Your notes",
];
const fixtureById = new Map(Object.values(sampleExercises).map((exercise) => [exercise.id, exercise]));

export function prepareCatalogImport(csv) {
  const parsed = parse(csv, {
    bom: true,
    skip_empty_lines: true,
    columns(header) {
      if (!isDeepStrictEqual(header, headings)) throw new Error("Unexpected review CSV header.");
      return header;
    },
  });
  if (parsed.length !== exerciseReviewRows.length) throw new Error("Expected the complete 60-row review list.");

  const rawRows = new Map();
  const tags = (text, separator) => {
    const values = text.split(separator).map((tag) => tag.trim());
    if (values.some((tag) => !tag || tag.length > 200)) throw new Error("Invalid source tag.");
    return values;
  };
  for (const row of parsed) {
    if (!/^[1-9]\d*$/.test(row.ID) || rawRows.has(Number(row.ID))) throw new Error("Invalid or duplicate source ID.");
    const id = Number(row.ID);
    rawRows.set(id, {
      id, name: row.Exercise, category: row.Category,
      primaryMuscles: tags(row["Primary muscles"], ","),
      secondaryMuscles: tags(row["Secondary muscles"], ","),
      activityTags: tags(row["Potential sport/activity tags"], ","),
      movementTags: tags(row["Movement / training tags"], ";"),
      keep: row["Keep?"],
      notes: row["Your notes"],
    });
  }

  return exerciseReviewRows.map((snapshotRow) => {
    const raw = rawRows.get(snapshotRow.id);
    if (!isDeepStrictEqual(raw, snapshotRow)) throw new Error(`Source row #${snapshotRow.id} differs from the checked-in review snapshot.`);
    const exercise = candidateInfo(raw, fixtureById.get(raw.id));
    const { goals } = filtersFromSource(raw);
    const facets = [];
    const add = (kind, labels) => {
      for (const label of labels) facets.push({ exercise_id: raw.id, kind, facet_key: label.toLowerCase(), label });
    };
    add("category", [raw.category]);
    add("body_focus", exercise.bodyFocus);
    add("training_goal", goals);
    add("activity", raw.activityTags);
    add("movement_tag", raw.movementTags);
    add("primary_muscle", raw.primaryMuscles);
    add("secondary_muscle", raw.secondaryMuscles);
    add("alias", exercise.aliases);
    return { id: raw.id, slug: exercise.slug, name: exercise.name, movement_pattern: exercise.pattern, raw, facets };
  });
}

export async function importCatalog(client, candidates) {
  if (new Set(candidates.map(({ slug }) => slug)).size !== candidates.length) throw new Error("Duplicate catalog slugs.");
  await client.query("begin");
  try {
    // Serializes this import, not ordinary catalog reads or editorial changes.
    await client.query("select pg_advisory_xact_lock(109492, 60)");
    const { rows } = await client.query(`
      select exercise.id, review.source_dataset, review.raw_row
      from public.catalog_exercises as exercise
      left join catalog_private.exercise_review as review on review.exercise_id = exercise.id
      where exercise.id = any($1::integer[])
    `, [candidates.map(({ id }) => id)]);
    const existing = new Map(rows.map((row) => [row.id, row]));
    const fresh = candidates.filter((candidate) => {
      const current = existing.get(candidate.id);
      if (!current) return true;
      if (current.source_dataset !== sourceDataset || !isDeepStrictEqual(current.raw_row, candidate.raw)) {
        throw new Error(`Reserved exercise ID #${candidate.id} conflicts with existing data; no import changes were made.`);
      }
      return false;
    });

    if (fresh.length) {
      const exercises = fresh.map(({ facets: _facets, ...exercise }) => exercise);
      const facets = fresh.flatMap((exercise) => exercise.facets);
      await client.query(`
        insert into public.catalog_exercises (id, slug, name, movement_pattern)
        select id, slug, name, movement_pattern
        from jsonb_to_recordset($1::jsonb) as row(id integer, slug text, name text, movement_pattern text)
      `, [JSON.stringify(exercises)]);
      await client.query(`
        insert into catalog_private.exercise_review (exercise_id, source_dataset, raw_row)
        select id, $2, raw
        from jsonb_to_recordset($1::jsonb) as row(id integer, raw jsonb)
      `, [JSON.stringify(exercises), sourceDataset]);
      await client.query(`
        insert into public.catalog_facets (kind, facet_key, label)
        select distinct on (kind, facet_key) kind, facet_key, label
        from jsonb_to_recordset($1::jsonb) as row(exercise_id integer, kind text, facet_key text, label text)
        order by kind, facet_key, exercise_id
        on conflict (kind, facet_key) do nothing
      `, [JSON.stringify(facets)]);
      await client.query(`
        insert into public.catalog_exercise_facets (exercise_id, facet_id)
        select distinct row.exercise_id, facet.id
        from jsonb_to_recordset($1::jsonb) as row(exercise_id integer, kind text, facet_key text)
        join public.catalog_facets as facet using (kind, facet_key)
      `, [JSON.stringify(facets)]);
    }

    await client.query("commit");
    return { imported: fresh.length, unchanged: candidates.length - fresh.length };
  } catch (error) {
    await client.query("rollback");
    throw error;
  }
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args[0] === "--validate";
  const csvPath = dryRun ? args[1] : args[0];
  if (!csvPath || args.length !== (dryRun ? 2 : 1)) throw new Error("Usage: npm run catalog:import -- [--validate] PATH_TO_REVIEW_CSV");
  const candidates = prepareCatalogImport(await readFile(csvPath, "utf8"));
  if (dryRun) {
    console.log(`Validated ${candidates.length} candidates; no database connection.`);
    return;
  }

  const connectionString = process.env.CATALOG_MIGRATION_DATABASE_URL;
  if (!connectionString) throw new Error("Set CATALOG_MIGRATION_DATABASE_URL in the shell for the intended database.");
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 10_000 });
  try {
    await client.connect();
    const { imported, unchanged } = await importCatalog(client, candidates);
    console.log(`${imported} candidates imported, ${unchanged} unchanged; no publication performed.`);
  } finally {
    await client.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    // A configured connection string can contain credentials. Never print it, or
    // driver errors that might include server-provided details.
    const message = error.code ? `Database or input error (${error.code}); no successful import reported.`
      : error.constructor === Error && !/postgres(?:ql)?:\/\//i.test(error.message) ? error.message
      : "Import failed; check the CSV and database configuration.";
    console.error(message);
    process.exitCode = 1;
  });
}
