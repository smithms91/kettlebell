"use client";

import { useSyncExternalStore } from "react";
import { defaultDraft, loadDraft, persistDraft, type DraftStorageState, type WorkoutDraft } from "./draft";

type Snapshot = { draft: WorkoutDraft; storage: DraftStorageState };
const initial: Snapshot = { draft: defaultDraft, storage: "loading" };
let snapshot = initial;
const listeners = new Set<() => void>();
const getStorage = () => window.localStorage;

function publish(next: Snapshot) {
  snapshot = next;
  for (const listener of listeners) listener();
}

function initialize() {
  if (snapshot.storage === "loading") publish(loadDraft(getStorage));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  initialize();
  return () => { listeners.delete(listener); };
}

export function updateDraft(change: (draft: WorkoutDraft) => WorkoutDraft) {
  initialize();
  const draft = change(snapshot.draft);
  if (draft !== snapshot.draft) {
    // Keep the new draft in memory even when browser storage is blocked or full.
    publish({ draft, storage: persistDraft(getStorage, draft) });
  }
}

/** Replace the whole draft (used when editing a sample into the builder). */
export function replaceDraft(draft: WorkoutDraft) {
  initialize();
  publish({ draft, storage: persistDraft(getStorage, draft) });
}


export function useWorkoutDraft() {
  return useSyncExternalStore(subscribe, () => snapshot, () => initial);
}
