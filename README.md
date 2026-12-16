# Iron & Intent

Guest-first kettlebell workout app built with Next.js App Router and TypeScript. Iron & Intent is a working name.

## Run locally

Use Node.js 22 or newer and npm.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). With no source configuration, `npm run dev` uses the 60 local review candidates. For a built fixture preview, run `npm run build` then `CATALOG_SOURCE=fixtures npm start`. The preview needs no account or database. Run `npm test` and `npm run typecheck` for code checks.

## What’s here

- `/` — home and a preview of the sample sessions.
- `/my-workouts` — Google/GitHub sign-in and private saved workouts; guest training stays available without sign-in.
- `/about`, `/contact`, `/privacy` — short company and policy placeholders linked from the site footer.
- `/exercises` — the published catalog in Supabase mode, or all 60 review candidates in fixture mode. Search by name, alias, or tag. Select multiple values in a facet to match any; different facets narrow results together. Choose 10, 20, 50, or 100 results per page with bottom pagination. Filters and paging are shareable in the URL.
- `/exercises/[slug]` — source tags, the existing draft cues where available, and labeled demo and diagram placeholders. The back link restores catalog filters. Sport tags describe training context; they are not medical or performance claims.
- `/workouts` — all sample sessions.
- `/workouts/[slug]` — instructions, exercise order, targets, cues, muscle focus, and labeled placeholders for demos and diagrams. Start workout opens the sample player. Edit workout copies the session into the builder so you can change reps, order, or movements. Unknown slugs return a 404 and link back to the list.
- `/workout/run/[slug]` — run one of the sample sessions directly, with its planned movements and targets. Rounds-based samples default to For time (stopwatch + round checklist) and can switch to EMOM or Work/rest (30s on / 60s off); The Minute Club and The Crucible stay EMOM-only. EMOM can use reps-then-rest or full-minute pace. This does not change the custom draft or require the catalog. Sample set includes beginner, intermediate (including golf and core), and advanced sessions.
- `/workout/build` — pick and reorder movements, then choose EMOM, For time, or Work/rest. Optional per-exercise targets (reps/holds) appear for For time and rep-based EMOM; Work/rest hides them because the interval is the prescription. EMOM also chooses reps-then-rest or full-minute pace. For time supports minutes and seconds; EMOM requires at least one movement and whole minutes. For Work/rest set work seconds, rest seconds (including zero), and rounds; the builder shows the total before launch.
- `/workout/run` — custom session player. EMOM advances each minute, For time lets you advance manually against a countdown, and Work/rest advances one exercise per work interval. A round is one pass through the list; with no exercises, a Work/rest round is one work interval. A Work/rest session ends after the final work interval rather than adding a last rest. All modes support pause, resume, end, completion, and restart.

Both players open a full-screen view on start. Use **Full screen** to preview or reopen it, and **×** or Escape to return to the page without stopping the clock. **Pause** reveals **End session**. Previous/next moves between exercises; for EMOM and Work/rest it jumps to the start of the selected work block without adding skipped time to elapsed time. For stopwatch sessions, use **Round done** after the entire checklist. Selected movements include looping illustrations when space and motion preferences allow.

Exercise pages and the custom builder/player use the server-only `ExerciseSource` in `src/data/exercises.ts`. The versioned draft stores stable numeric exercise IDs, timer format, and duration/interval settings, with a same-tab memory fallback when storage fails. Older drafts keep their duration and order. Reload restores only the draft, never an in-progress timer. A draft can still contain an unavailable exercise (including a candidate hidden in Supabase mode); the builder lets guests remove it without losing the rest of the draft.

## My Workouts

The fixture preview remains guest-only unless account settings are supplied. When enabled, **Save workout** in the builder takes you to **My Workouts**, where signing in returns you to an explicit naming and save step. Signing in alone never uploads a workout. Reopen or delete named private saves while signed into the same account. Opening a save does not transfer a running timer, and editing it in the builder only changes the local copy until you save again. Free accounts can keep up to 4 saved workouts at once. Reaching that cap opens an upgrade prompt linking to `/premium`, which lists benefits and does not take payment. Signed-in accounts also keep a private history of finished and ended sessions at `/history`. History is not locked behind Premium. A signed-in account can copy a private link to one saved workout or one history session. Opening it does not require an account. The page shows how to do each exercise and can start that timer. It is not a public profile. Sharing is not locked behind Premium. Profile customization and timer sound cues are still coming soon. Premium checkout is Stripe-hosted and stays closed until `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_ID`, and `WORKOUT_AUTH_SECRET_KEY` are set. An active or trialing subscription for that price removes the 4-save cap. Signed-in accounts can favorite a saved workout from My Workouts, or a pre-made workout from its page. Favorites stay private. Start again opens that workout’s exercises and reps. A public profile is not part of this slice; session rows stay private.

1. Apply `private_saved_workouts` and `private_workout_sessions` to a local/test Supabase database. The migrations grant signed-in, owner-only read/insert/delete and no guest access. Session rows are private; clients cannot set visibility. On an existing environment, match the migration history before applying it.
2. Set `WORKOUT_AUTH_URL` (Supabase origin), `WORKOUT_AUTH_PUBLISHABLE_KEY`, and `WORKOUT_AUTH_ORIGIN` (the exact browser-facing app origin). Keep catalog configuration separate. `WORKOUT_AUTH_PROVIDERS` defaults to `google`; set it to `google,github` after configuring both providers. Only HTTPS or HTTP loopback origins are supported.
3. Configure [Google](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) and optionally [GitHub](https://supabase.com/docs/guides/auth/social-sign-in/auth-github) in Supabase Auth. Register the **Supabase** `/auth/v1/callback` URL with those providers, set the Supabase Site URL to the app origin, and allow-list the **app** `/auth/callback` URL in Supabase. Provider client secrets belong in Supabase configuration, not the app or Git. For local OAuth, use the same host (`127.0.0.1` or `localhost`) in the local auth redirects, app configuration, and browser. Hosted setup is separate from the local preview.
4. Run `psql -f tests/saved-workouts-rls.sql` against a disposable Supabase test database with the migration applied. It verifies isolation with two users and rolls the test data back.

## Local Supabase catalog

1. With Docker available, run `npx supabase@3.5.0 start` to start the local stack and apply the checked-in migration. `supabase/config.jsonc` exposes only the `public` schema and requires explicit Data API grants. Nothing links to a hosted project.
2. Verify the review file with `npm run catalog:import -- --validate /path/to/kettlebell_exercise_review_list.csv`. For local import, set `CATALOG_MIGRATION_DATABASE_URL` in the shell to the **local** database connection from the CLI, then run `npm run catalog:import -- /path/to/kettlebell_exercise_review_list.csv`. Keep the connection string in the import shell only, not the app environment.
3. Configure the app with `CATALOG_SOURCE=supabase`, `SUPABASE_URL` (local API origin), and `SUPABASE_PUBLISHABLE_KEY` from the local CLI. See `.env.example`. The guest reader uses just the publishable key, not a database URL or privileged API key. Configuration and read failures show a catalog-unavailable screen without falling back to fixtures; missing/unpublished details return 404. Home and sample workout routes remain independent.
4. Against the local database, run `psql -f tests/catalog-rls.sql` using a local owner connection configured via libpq environment or service settings. This test makes two synthetic rows visible only inside a rolled-back transaction. After a normal import, the Supabase-backed app has an empty published catalog until editorial publication.

The importer validates the CSV against the checked-in snapshot, reserves IDs 1–60 (including distinct candidates #5 and #44), preserves prior slugs, and normalizes facets. Raw review metadata lives in the unexposed `catalog_private` schema. Imports never publish rows, overwrite edits, or import provisional cues into the database; a repeat with the same source is a no-op. To regenerate the snapshot from a deliberately reviewed source revision, run `python3 scripts/snapshot-exercise-review.py /path/to/kettlebell_exercise_review_list.csv`; imports reject changes to already imported source IDs pending explicit reconciliation.

Before hosted rollout, confirm the dedicated project and grant separately scoped migration/import access. Use its HTTPS project origin and publishable key in app configuration, and expose `public` in the project's Data API. Publishing is a separate editorial action: review the copy and normalized tags, set approved summary/cues, and explicitly publish the row. The schema requires reviewed content fields to be present but does not confer approval. The hosted expansion past the original 60 is recorded in `scripts/editorial-catalog-expansion.sql` (IDs 1000–1049). That script is not a migration: local catalog tests still expect an unpublished 60-row import.
