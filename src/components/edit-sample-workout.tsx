"use client";

import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { WorkoutDraft } from "@/workout/draft";
import { replaceDraft, useWorkoutDraft } from "@/workout/draft-store";

export function EditSampleWorkout({
  draft,
  missing,
  workoutTitle,
}: {
  draft: WorkoutDraft;
  missing: readonly string[];
  workoutTitle: string;
}) {
  const router = useRouter();
  const { draft: current, storage } = useWorkoutDraft();
  const [error, setError] = useState("");
  const canEdit = draft.exerciseIds.length > 0 && storage !== "loading";

  function edit() {
    setError("");
    if (!canEdit) {
      setError(missing.length
        ? `These movements aren’t in the catalog yet: ${missing.join(", ")}.`
        : "This sample couldn’t be opened in the builder.");
      return;
    }
    if (missing.length) {
      const proceed = window.confirm(
        `${workoutTitle} is missing ${missing.join(", ")} in the catalog. Continue with the movements that are available?`,
      );
      if (!proceed) return;
    } else if (current.exerciseIds.length > 0) {
      const proceed = window.confirm(
        "Replace your current builder draft with this sample’s exercises, order, and targets?",
      );
      if (!proceed) return;
    }
    replaceDraft(draft);
    router.push("/workout/build?from=sample");
  }

  return (
    <div className="sample-edit">
      <button
        type="button"
        className="workout-control sample-edit-button"
        onClick={edit}
        disabled={storage === "loading" || draft.exerciseIds.length === 0}
      >
        <Pencil size={16} aria-hidden="true" /> Edit workout
      </button>

      <p className="workout-hint">
        Open the builder with this session’s exercises so you can change reps, reorder, or swap movements.
      </p>
      {error && <p className="workout-error" role="alert">{error}</p>}
    </div>
  );
}
