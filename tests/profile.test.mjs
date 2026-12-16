import assert from "node:assert/strict";
import test from "node:test";
import { isPublicId, newPublicId, profileFollowersPath, profileFollowingPath, profilePath } from "../src/auth/public-id.ts";
import { parseSessionLog } from "../src/workout/history.ts";
import { formatProfileDuration, tallySession } from "../src/workout/profile-totals.ts";
import { readProfilePeople, readPublicProfile } from "../src/workout/public-profile.ts";

const clientId = "820987e4-f48c-4a85-bb9b-0f3777140001";

test("public profile links use a 12 character id", () => {
  assert.equal(isPublicId("abc123def456"), true);
  assert.equal(isPublicId("ABC123def456"), false);
  assert.equal(isPublicId("abc123def45"), false);
  const id = newPublicId();
  assert.equal(isPublicId(id), true);
  assert.equal(profilePath(id), `/profile/${id}`);
  assert.equal(profileFollowersPath(id), `/profile/${id}/followers`);
  assert.equal(profileFollowingPath(id), `/profile/${id}/following`);
});

test("completed workout totals count reps and skip volume without weight", () => {
  const emom = tallySession({ mode: "emom", durationSeconds: 180, rounds: 3, targets: ["10 reps", "8 reps"] });
  assert.equal(emom.totalReps, 28);
  assert.equal(emom.volumeLb, null);

  const countdown = tallySession({ mode: "countdown", durationSeconds: 60, rounds: 3, targets: ["6 reps per side 12 kg"] });
  assert.equal(countdown.totalReps, 12);
  assert.equal(countdown.volumeLb, 317);

  const timed = tallySession({ mode: "countdown", durationSeconds: 30, rounds: 1, targets: ["30 sec per side"] });
  assert.equal(timed.totalReps, 0);
  assert.equal(timed.volumeLb, null);

  const intervals = tallySession({ mode: "intervals", durationSeconds: 90, rounds: 3, targets: ["5 reps 20 lb"] });
  assert.equal(intervals.totalReps, 15);
  assert.equal(intervals.volumeLb, 300);

  const mixed = tallySession({ mode: "stopwatch", durationSeconds: 0, rounds: 2, targets: ["10 reps", "4 reps 16 lb"] });
  assert.equal(mixed.totalReps, 28);
  assert.equal(mixed.volumeLb, 128);
  assert.equal(formatProfileDuration(90), "1m 30s");
  assert.equal(formatProfileDuration(3600), "1h");
});

test("a public profile payload leaves out private account fields", () => {
  const profile = readPublicProfile({
    publicId: "abc123def456",
    displayName: " Mike ",
    avatarUrl: "https://example.com/a.png",
    followers: 1,
    following: 2,
    completed: 3,
    totalReps: 40,
    volumeLb: null,
    isOwner: false,
    viewerFollows: true,
    recent: [{ name: "Swing", elapsedSeconds: 90, completedAt: "2026-12-15T01:00:00Z" }],
    email: "hidden@example.com",
    owner_id: clientId,
  });
  assert.equal(profile.displayName, "Mike");
  assert.equal(profile.premium, false);
  assert.equal(profile.volumeLb, null);
  assert.equal(profile.viewerFollows, true);
  assert.equal(readPublicProfile({ ...profile, premium: true }).premium, true);
  assert.equal("email" in profile, false);
  assert.equal("owner_id" in profile, false);
  assert.equal(readPublicProfile({ publicId: "not-a-profile" }), undefined);
  assert.equal(readPublicProfile({ ...profile, avatarUrl: "http://example.com/a.png" }).avatarUrl, null);
  const people = readProfilePeople([
    { publicId: "abc123def456", displayName: " Mira Hale ", avatarUrl: "https://example.com/a.png", email: "hidden@example.com" },
    { publicId: "not-an-id", displayName: "Skip" },
  ]);
  assert.deepEqual(people, [{ publicId: "abc123def456", displayName: "Mira Hale", avatarUrl: "https://example.com/a.png" }]);
  assert.equal("email" in people[0], false);
});

test("session logs keep targets aligned with the exercises", () => {
  const parsed = parseSessionLog({
    clientId,
    name: "Foundation",
    source: "sample",
    exerciseIds: [44, 5],
    exerciseNames: ["Swing", "Squat"],
    mode: "emom",
    durationSeconds: 120,
    workSeconds: 30,
    restSeconds: 60,
    rounds: 3,
    emomPace: "reps",
    targets: ["10 reps", "16 kg"],
    outcome: "completed",
    elapsedSeconds: 120,
  });
  assert.deepEqual(parsed.targets, ["10 reps", "16 kg"]);
  assert.equal(parseSessionLog({ ...parsed, clientId, emomPace: "reps", targets: ["10 reps"] }), undefined);
});
