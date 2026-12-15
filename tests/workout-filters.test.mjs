import assert from "node:assert/strict";
import test from "node:test";
import { sampleWorkouts } from "../src/data/sample-workouts.ts";
import { filterWorkouts, memberHit, premadeHit, readWorkoutView } from "../src/data/workout-filters.ts";
import { readCommunityWorkout } from "../src/workout/community-workouts.ts";

const empty = { query: "", source: [], body: [], goal: [], sport: [] };
const premade = sampleWorkouts.map(premadeHit);
const titles = (filters) => filterWorkouts(premade, { ...empty, ...filters }).map((workout) => workout.title);

test("a blank search keeps every pre-made workout", () => {
  assert.equal(titles({ query: "  " }).length, sampleWorkouts.length);
});

test("legs matches the lower-body workout and golf matches the golf workout", () => {
  assert.deepEqual(titles({ query: "Legs" }), ["Lower Body Builder"]);
  assert.deepEqual(titles({ sport: ["golf"] }), ["Fairway Strength"]);
  assert.deepEqual(titles({ body: ["core"] }), ["Midline Steady"]);
});

test("pre-made and user-created filters stay separate", () => {
  const member = readCommunityWorkout({
    workoutId: "83fae452-cc92-467c-8a56-20481a113c3a",
    publicId: "abc123def456",
    author: "Alex",
    name: "Leg day",
    exerciseIds: [4],
    targets: ["8 reps"],
    mode: "countdown",
    durationSeconds: 600,
    workSeconds: 30,
    restSeconds: 30,
    rounds: 3,
    emomPace: "reps",
    email: "hidden@example.com",
  });
  assert.equal("email" in member, false);
  const hit = memberHit(member, new Map([[4, {
    name: "Goblet squat",
    aliases: ["front squat"],
    bodyFocus: ["lower-body"],
    goals: ["strength"],
    sports: [],
  }]]));
  const found = filterWorkouts([hit, ...premade], { ...empty, query: "legs", source: ["member"] });
  assert.deepEqual(found.map((workout) => workout.title), ["Leg day"]);
  assert.equal(filterWorkouts([hit], { ...empty, source: ["premade"] }).length, 0);
});

test("workout links keep the search", () => {
  const view = readWorkoutView(new URLSearchParams("q=golf&body=lower-body&source=premade&page=2"));
  assert.equal(view.query, "golf");
  assert.deepEqual(view.body, ["lower-body"]);
  assert.deepEqual(view.source, ["premade"]);
  assert.equal(view.page, 2);
  assert.equal(readCommunityWorkout({ workoutId: "not-an-id", publicId: "abc123def456" }), undefined);
});
