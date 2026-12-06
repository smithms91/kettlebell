-- Per-exercise prescriptions (reps/holds) and EMOM pace for saved workouts.
alter table public.saved_workouts
  add column exercise_targets text[] not null default '{}',
  add column emom_pace text not null default 'reps'
    check (emom_pace in ('reps', 'full_minute'));

update public.saved_workouts
set exercise_targets = coalesce(array_fill(''::text, array[cardinality(exercise_ids)]), '{}'::text[]);

alter table public.saved_workouts
  add constraint saved_workout_targets_aligned check (
    cardinality(exercise_targets) = cardinality(exercise_ids)
    and array_position(exercise_targets, null) is null
    and cardinality(exercise_targets) <= 256
  );

revoke insert on public.saved_workouts from authenticated;
grant insert (
  id, name, exercise_ids, exercise_targets, timer_mode, duration_seconds,
  work_seconds, rest_seconds, rounds, emom_pace
) on public.saved_workouts to authenticated;
