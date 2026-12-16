import assert from "node:assert/strict";
import test from "node:test";
import { sampleWorkouts } from "../src/data/sample-workouts.ts";
import { filterWorkouts, memberHit, premadeHit, readWorkoutView } from "../src/data/workout-filters.ts";
import { capCardMovements, cardMovementLimit } from "../src/workout/card-movements.ts";
import { readCommunityWorkout, readProfileWorkouts } from "../src/workout/community-workouts.ts";

const empty = { query: "", source: [], body: [], goal: [], sport: [] };
const premade = sampleWorkouts.map(premadeHit);
const titles = (filters) => filterWorkouts(premade, { ...empty, ...filters }).map((workout) => workout.title);

test("a blank search keeps every pre-made workout", () => {
  assert.equal(titles({ query: "  " }).length, sampleWorkouts.length);
});

test("pre-made cards keep the sentence and list each exercise", () => {
  const foundation = premade.find((workout) => workout.title === "The Foundation");
  assert.equal(foundation.summary, "Start with a hinge, a pull, and a carry to get comfortable with the bell.");
  assert.equal(foundation.formatLabel, "3 rounds");
  assert.deepEqual(foundation.movements, [
    { name: "Kettlebell deadlift", target: "8 reps" },
    { name: "Single-arm row", target: "6 reps per side" },
    { name: "Suitcase carry", target: "30 sec per side" },
  ]);
});

test("a hundred exercises stay a short card", () => {
  const movements = Array.from({ length: 100 }, (_, index) => ({ name: `Move ${index + 1}`, target: "10 reps" }));
  const capped = capCardMovements(movements);
  assert.equal(cardMovementLimit, 4);
  assert.equal(capped.shown.length, 4);
  assert.equal(capped.shown[0].name, "Move 1");
  assert.equal(capped.shown[3].name, "Move 4");
  assert.equal(capped.hiddenCount, 96);
  assert.equal(capCardMovements(movements.slice(0, 4)).hiddenCount, 0);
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
  assert.equal(hit.authorName, "Alex");
  assert.equal(hit.authorHref, "/profile/abc123def456");
  assert.equal(hit.levelLabel, "");
  assert.equal(hit.formatLabel, "For time");
  assert.deepEqual(hit.movements, [{ name: "Goblet squat", target: "8 reps" }]);
  assert.equal(memberHit({ ...member, mode: "emom" }, new Map()).formatLabel, "EMOM");
  assert.equal(
    memberHit({ ...member, mode: "intervals", workSeconds: 40, restSeconds: 20, rounds: 3 }, new Map()).formatLabel,
    "Work/rest · 40s on / 20s off · 3 rounds",
  );
  assert.equal(hit.summary, "");
  const described = memberHit({ ...member, description: "  Slow squats for legs. " }, new Map([[4, {
    name: "Goblet squat", aliases: [], bodyFocus: ["lower-body"], goals: ["strength"], sports: [],
  }]]));
  assert.equal(described.summary, "Slow squats for legs.");
  assert.equal(filterWorkouts([described], { ...empty, query: "slow squats" }).length, 1);
  assert.equal(filterWorkouts([hit], { ...empty, source: ["premade"] }).length, 0);
  const unnamed = memberHit({ ...member, author: null }, new Map());
  assert.equal(unnamed.authorName, "Athlete");
  assert.equal(unnamed.authorHref, "/profile/abc123def456");
  assert.deepEqual(unnamed.movements, [{ name: "Movement", target: "8 reps" }]);
});

test("workout links keep the search", () => {
  const view = readWorkoutView(new URLSearchParams("q=golf&body=lower-body&source=premade&page=2"));
  assert.equal(view.query, "golf");
  assert.deepEqual(view.body, ["lower-body"]);
  assert.deepEqual(view.source, ["premade"]);
  assert.equal(view.page, 2);
  assert.equal(readCommunityWorkout({ workoutId: "not-an-id", publicId: "abc123def456" }), undefined);
  assert.deepEqual(readProfileWorkouts([
    { workoutId: "83fae452-cc92-467c-8a56-20481a113c3a", name: "  Leg day  ", email: "hidden@example.com" },
    {
      workoutId: "83fae452-cc92-467c-8a56-20481a113c3a",
      name: "Swing minutes",
      mode: "emom",
      exerciseIds: [31],
      targets: ["15 reps"],
      ownerId: "hidden",
    },
    { workoutId: "not-an-id", name: "Skip" },
  ]), [
    {
      workoutId: "83fae452-cc92-467c-8a56-20481a113c3a",
      name: "Leg day",
      formatLabel: null,
      exerciseIds: [],
      targets: [],
    },
    {
      workoutId: "83fae452-cc92-467c-8a56-20481a113c3a",
      name: "Swing minutes",
      formatLabel: "EMOM",
      exerciseIds: [31],
      targets: ["15 reps"],
    },
  ]);
});
