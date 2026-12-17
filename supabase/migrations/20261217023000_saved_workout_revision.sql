-- The owner can revise a saved workout in place: name, description, exercises, reps, and timer.
-- The row id stays the same, so the list and the public workout page show that version.
-- owner_id, id, and created_at stay fixed. Visibility was already updatable.

grant update (
  name,
  description,
  exercise_ids,
  exercise_targets,
  timer_mode,
  duration_seconds,
  work_seconds,
  rest_seconds,
  rounds,
  emom_pace
) on public.saved_workouts to authenticated;
