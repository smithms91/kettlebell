import assert from "node:assert/strict";
import test from "node:test";
import { cuePeakGain, nextCue, playTimerCue } from "../src/workout/timer-sound.ts";

const intervals = (patch) => ({
  running: true,
  finished: false,
  kind: "intervals",
  phase: "work",
  round: 1,
  slot: 0,
  ...patch,
});

test("interval cues mark work, rest, and the next round", () => {
  assert.equal(nextCue(null, intervals()), "work");
  const work = intervals();
  assert.equal(nextCue(work, intervals({ phase: "rest" })), "rest");
  assert.equal(nextCue(intervals({ phase: "rest" }), intervals({ slot: 1 })), "work");
  assert.equal(nextCue(intervals({ phase: "rest", slot: 1 }), intervals({ round: 2, slot: 0 })), "round");
  assert.equal(nextCue(work, { ...work, running: false }), null);
  assert.equal(nextCue({ ...work, running: false }, work), null);
});

test("a finished session cues once, and emom rounds stay distinct from minutes", () => {
  const minute = { running: true, finished: false, kind: "emom", phase: "work", round: 1, slot: 1 };
  assert.equal(nextCue(minute, { ...minute, slot: 2 }), "work");
  assert.equal(nextCue(minute, { ...minute, round: 2, slot: 3 }), "round");
  assert.equal(nextCue(minute, { ...minute, running: false, finished: true }), "round");
  assert.equal(nextCue({ ...minute, running: false, finished: true }, { ...minute, running: false, finished: true }), null);
});

test("every timer cue ramps to a loud peak gain", () => {
  const peaks = [];
  class FakeGain {
    gain = {
      setValueAtTime() {},
      exponentialRampToValueAtTime(value) {
        if (value > 0.001) peaks.push(value);
      },
    };
    connect() {}
  }
  class FakeOscillator {
    frequency = { value: 0 };
    type = "sine";
    connect() {}
    start() {}
    stop() {}
  }
  class FakeAudioContext {
    state = "running";
    currentTime = 0;
    destination = {};
    createOscillator() { return new FakeOscillator(); }
    createGain() { return new FakeGain(); }
    resume() { return Promise.resolve(); }
  }
  globalThis.window = { AudioContext: FakeAudioContext };
  for (const cue of ["work", "rest", "round"]) playTimerCue(cue);
  assert.equal(cuePeakGain, 0.7);
  assert.deepEqual(peaks, [0.7, 0.7, 0.7, 0.7]);
});

test("stopwatch sound marks the start and a completed round, not checklist browsing", () => {
  const round = { running: true, finished: false, kind: "stopwatch", phase: "work", round: 1, slot: 1 };
  assert.equal(nextCue(null, round), "work");
  assert.equal(nextCue(round, { ...round, slot: 2 }), null);
  assert.equal(nextCue(round, { ...round, round: 2, slot: 2 }), "round");
});
