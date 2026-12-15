"use client";

import { useRouter } from "next/navigation";
import type { WorkoutDraft } from "@/workout/draft";
import { updateDraft } from "@/workout/draft-store";

export function OpenSharedWorkout({ name, draft }: { name: string; draft: WorkoutDraft }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="button button-primary"
      onClick={() => {
        if (!window.confirm(`Open “${name}” in the builder? It replaces the workout in this browser.`)) return;
        updateDraft(() => draft);
        router.push("/workout/build");
      }}
    >
      Open in builder
    </button>
  );
}
