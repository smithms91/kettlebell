import assert from "node:assert/strict";
import test from "node:test";
import { toAccountProfile } from "../src/auth/account.ts";
import { maxDisplayNameLength, parseDisplayName } from "../src/auth/display-name.ts";
import { authReturnPath, browserOrigin, isSameOrigin, libraryPath, pageAfterSignOut, readAccountConfig, safeReturnPath } from "../src/auth/config.ts";
import { canSaveAnotherWorkout, freeSavedWorkoutLimit, resolveAccountPlan, savedWorkoutLimit } from "../src/billing/plan.ts";
import { defaultDraft } from "../src/workout/draft.ts";
import { maxSavedDescriptionLength, parseSavedDraft, parseWorkoutRequest, savedWorkoutRecord, savedWorkoutWriteMode, toSavedWorkout } from "../src/workout/saved-workout.ts";

const id = "820987e4-f48c-4a85-bb9b-0f3777140001";
const env = { WORKOUT_AUTH_URL: "https://supabase.example", WORKOUT_AUTH_ORIGIN: "https://app.example",
  WORKOUT_AUTH_PUBLISHABLE_KEY: "sb_publishable_fake" };

test("auth is opt-in and accepts only configured providers, publishable keys, and origins", () => {
  assert.equal(readAccountConfig({ CATALOG_SOURCE: "fixtures" }), undefined);
  assert.deepEqual(readAccountConfig(env)?.providers, ["google"]);
  const config = readAccountConfig({ ...env, WORKOUT_AUTH_PROVIDERS: "google, github" });
  assert.deepEqual(config.providers, ["google", "github"]);
  assert.equal(isSameOrigin(env.WORKOUT_AUTH_ORIGIN, config), true);
  assert.equal(isSameOrigin("https://app.example.other", config), false);
  for (const patch of [{ WORKOUT_AUTH_URL: "http://supabase.example" }, { WORKOUT_AUTH_ORIGIN: "https://app.example/a" },
    { WORKOUT_AUTH_PUBLISHABLE_KEY: "sb_secret_fake" }, { WORKOUT_AUTH_PROVIDERS: "email" }]) {
    assert.throws(() => readAccountConfig({ ...env, ...patch }), /Invalid My Workouts/);
  }
  assert.equal(libraryPath("https://elsewhere.test/"), "/my-workouts");
  assert.equal(libraryPath("builder"), "/my-workouts?from=builder");
  assert.equal(libraryPath("history"), "/history");
  assert.equal(libraryPath("account"), "/account");
  assert.equal(safeReturnPath("/exercises"), "/exercises");
  assert.equal(safeReturnPath("/workout/build?from=sample"), "/workout/build?from=sample");
  assert.equal(safeReturnPath("https://elsewhere.test/"), undefined);
  assert.equal(safeReturnPath("//elsewhere.test"), undefined);
  assert.equal(safeReturnPath("/login"), undefined);
  assert.equal(safeReturnPath("/login?next=/"), undefined);
  assert.equal(authReturnPath("/exercises"), "/exercises");
  assert.equal(authReturnPath("builder"), "/my-workouts?from=builder");
  assert.equal(pageAfterSignOut("/exercises"), "/exercises");
  assert.equal(pageAfterSignOut("/exercises?q=swing"), "/exercises?q=swing");
  assert.equal(pageAfterSignOut("/my-workouts"), "/workouts");
  assert.equal(pageAfterSignOut("/my-workouts?from=builder"), "/workouts");
  assert.equal(pageAfterSignOut("https://elsewhere.test/exercises"), "/workouts");
});

test("loopback previews treat localhost and 127.0.0.1 as the same app origin", () => {
  const config = readAccountConfig({
    ...env,
    WORKOUT_AUTH_ORIGIN: "http://localhost:3000",
  });
  assert.equal(isSameOrigin("http://127.0.0.1:3000", config), true);
  assert.equal(isSameOrigin("http://[::1]:3000", config), true);
  assert.equal(isSameOrigin("http://127.0.0.1:3001", config), false);
  assert.equal(isSameOrigin("https://127.0.0.1:3000", config), false);
  assert.equal(browserOrigin("http://127.0.0.1:3000", config), "http://127.0.0.1:3000");
  assert.equal(browserOrigin("https://evil.example", config), "http://localhost:3000");
});

test("free accounts cap concurrent saved workouts until a matching subscription is active", async () => {
  assert.equal(await resolveAccountPlan("any-user"), "free");
  const price = "price_abc123XYZ";
  const read = async () => ({ status: "active", priceId: price });
  assert.equal(await resolveAccountPlan("any-user", read, price), "premium");
  assert.equal(await resolveAccountPlan("any-user", async () => ({ status: "trialing", priceId: price }), price), "premium");
  assert.equal(await resolveAccountPlan("any-user", async () => ({ status: "active", priceId: "price_other" }), price), "free");
  assert.equal(await resolveAccountPlan("any-user", async () => ({ status: "canceled", priceId: price }), price), "free");
  assert.equal(await resolveAccountPlan("any-user", async () => { throw new Error("down"); }, price), "free");
  assert.equal(savedWorkoutLimit("free"), freeSavedWorkoutLimit);
  assert.equal(freeSavedWorkoutLimit, 4);
  assert.equal(canSaveAnotherWorkout("free", 3), true);
  assert.equal(canSaveAnotherWorkout("free", 4), false);
  assert.equal(canSaveAnotherWorkout("premium", 40), true);
});

test("a display name is saved separately from the Google account name", () => {
  assert.equal(parseDisplayName("  Coach   Mike  "), "Coach Mike");
  assert.equal(parseDisplayName("   "), null);
  assert.equal(parseDisplayName(""), null);
  assert.equal(parseDisplayName("x".repeat(maxDisplayNameLength)), "x".repeat(maxDisplayNameLength));
  assert.equal(parseDisplayName("x".repeat(maxDisplayNameLength + 1)), undefined);
  assert.equal(parseDisplayName("Mike\u0000"), undefined);
  assert.equal(parseDisplayName("Mike\u202e"), undefined);
  assert.equal(parseDisplayName(48), undefined);
  assert.equal(maxDisplayNameLength, 48);
  assert.equal(toAccountProfile({
    email: "lifter@example.com",
    user_metadata: { full_name: "Google Name" },
  })?.displayName, undefined);
});

test("account profiles keep only display-safe Google fields", () => {
  assert.deepEqual(toAccountProfile({
    email: " lifter@example.com ",
    user_metadata: {
      full_name: " Test Lifter ",
      avatar_url: "https://lh3.googleusercontent.com/a/example",
      picture: "javascript:alert(1)",
    },
  }), {
    email: "lifter@example.com",
    name: "Test Lifter",
    avatarUrl: "https://lh3.googleusercontent.com/a/example",
  });
  assert.equal(toAccountProfile({ email: "", user_metadata: {} }), undefined);
  assert.deepEqual(toAccountProfile({
    email: "lifter@example.com",
    user_metadata: { picture: "http://insecure.example/avatar.png" },
  }), { email: "lifter@example.com" });
});

test("a named save keeps ordered IDs and all timer settings", () => {
  const draft = {
    ...defaultDraft,
    mode: "intervals",
    exerciseIds: [44, 5],
    targets: ["", ""],
    durationSeconds: 90,
  };
  const parsed = parseWorkoutRequest({ id, name: "  Long Rest  ", draft });
  assert.deepEqual(parsed, { id, name: "Long Rest", description: "", draft });
  const created_at = "2026-12-06T02:00:00Z";
  assert.deepEqual(toSavedWorkout({
    id, name: "Long Rest", exercise_ids: [44, 5], exercise_targets: ["", ""], timer_mode: "intervals",
    duration_seconds: 90, work_seconds: 30, rest_seconds: 60, rounds: 3, emom_pace: "reps", created_at,
  }), { ...parsed, createdAt: created_at, isPublic: false });
  assert.equal(toSavedWorkout({
    id, name: "Long Rest", exercise_ids: [44, 5], exercise_targets: ["", ""], timer_mode: "intervals",
    duration_seconds: 90, work_seconds: 30, rest_seconds: 60, rounds: 3, emom_pace: "reps", created_at,
    is_public: true,
  })?.isPublic, true);
});

test("saving an existing workout revises that row, including when the free plan is full", () => {
  assert.equal(savedWorkoutWriteMode(true, false), "update");
  assert.equal(savedWorkoutWriteMode(true, true), "update");
  assert.equal(savedWorkoutWriteMode(false, false), "limit");
  assert.equal(savedWorkoutWriteMode(false, true), "create");
  const draft = {
    ...defaultDraft,
    mode: "countdown",
    exerciseIds: [44, 5],
    targets: ["10", "12"],
    durationSeconds: 75,
  };
  assert.deepEqual(savedWorkoutRecord("Private A revised", "", draft, false), {
    name: "Private A revised",
    description: "",
    exercise_ids: [44, 5],
    exercise_targets: ["10", "12"],
    timer_mode: "countdown",
    duration_seconds: 75,
    work_seconds: draft.intervals.workSeconds,
    rest_seconds: draft.intervals.restSeconds,
    rounds: draft.intervals.rounds,
    emom_pace: "reps",
    is_public: false,
  });
});

test("save validation rejects invalid snapshots and supports timer-only workouts", () => {
  assert.equal(parseSavedDraft(defaultDraft), undefined);
  assert.equal(parseSavedDraft({ ...defaultDraft, exerciseIds: [2, 2], targets: ["", ""] }), undefined);
  assert.equal(parseSavedDraft({ ...defaultDraft, exerciseIds: [2_147_483_648], targets: [""] }), undefined);
  assert.equal(parseSavedDraft({
    ...defaultDraft, mode: "intervals", exerciseIds: [2], targets: [""],
    intervals: { workSeconds: 600, restSeconds: 600, rounds: 100 },
  }), undefined);
  const countdown = { ...defaultDraft, mode: "countdown", durationSeconds: 1, exerciseIds: [], targets: [] };
  assert.deepEqual(parseSavedDraft(countdown), countdown);
  const withTargets = {
    ...defaultDraft, mode: "countdown", durationSeconds: 90, exerciseIds: [5], targets: ["10 reps"], emomPace: "reps",
  };
  assert.deepEqual(parseSavedDraft(withTargets), withTargets);
  assert.equal(parseSavedDraft({ ...withTargets, targets: [] }), undefined);
  for (const name of ["", "a".repeat(81), "bad\u0000name"]) assert.equal(parseWorkoutRequest({ id, name, draft: countdown }), undefined);
  assert.equal(parseWorkoutRequest({ id: "bad", name: "Test", draft: countdown }), undefined);
  assert.equal(parseWorkoutRequest({ id, name: "Test", description: "  Slow and steady. ", draft: countdown })?.description, "Slow and steady.");
  assert.equal(parseWorkoutRequest({ id, name: "Test", description: " \n ", draft: countdown })?.description, "");
  assert.equal(parseWorkoutRequest({ id, name: "Test", description: "a".repeat(maxSavedDescriptionLength), draft: countdown })?.description.length, maxSavedDescriptionLength);
  assert.equal(parseWorkoutRequest({ id, name: "Test", description: "a".repeat(maxSavedDescriptionLength + 1), draft: countdown }), undefined);
  assert.equal(parseWorkoutRequest({ id, name: "Test", description: "bad\u0000text", draft: countdown }), undefined);
  assert.equal(maxSavedDescriptionLength, 160);
  const created_at = "2026-12-06T02:00:00Z";
  assert.equal(toSavedWorkout({
    id, name: "Described", exercise_ids: [], exercise_targets: [], timer_mode: "countdown",
    duration_seconds: 1, work_seconds: 30, rest_seconds: 30, rounds: 1, emom_pace: "reps", created_at,
    description: "  Hinge, then pull. ",
  })?.description, "Hinge, then pull.");
});

