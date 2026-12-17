"use client";

import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import type { WorkoutDraft } from "@/workout/draft";
import { updateDraft } from "@/workout/draft-store";

export function EditCommunityWorkout({ name, draft }: { name: string; draft: WorkoutDraft }) {
  const router = useRouter();

  return (
    <div className="sample-edit">
      <button
        type="button"
        className="workout-control sample-edit-button"
        onClick={() => {
          if (!window.confirm(`Open “${name}” in the builder? It replaces the workout in this browser.`)) return;
          updateDraft(() => draft);
          router.push("/workout/build");
        }}
      >
        <Pencil size={16} aria-hidden="true" /> Edit workout
      </button>
      <p className="workout-hint">Change these exercises, the order, or the reps.</p>
    </div>
  );
}
