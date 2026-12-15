-- Saved workouts can be found from the public workouts page.
-- The payload is the name, timer, exercises, and the author's display name.
-- Drafts, emails, and account ids stay off this list.

create or replace function public.list_community_workouts()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(listed.item order by listed.created_at desc), '[]'::jsonb)
  from (
    select w.created_at,
      jsonb_build_object(
        'workoutId', w.id,
        'publicId', p.public_id,
        'author', p.display_name,
        'name', w.name,
        'exerciseIds', w.exercise_ids,
        'targets', w.exercise_targets,
        'mode', w.timer_mode,
        'durationSeconds', w.duration_seconds,
        'workSeconds', w.work_seconds,
        'restSeconds', w.rest_seconds,
        'rounds', w.rounds,
        'emomPace', w.emom_pace
      ) as item
    from public.saved_workouts w
    join public.account_profiles p on p.owner_id = w.owner_id
    order by w.created_at desc, w.id
    limit 200
  ) listed;
$$;

create or replace function public.read_community_workout(p_public_id text, p_workout_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'workoutId', w.id,
    'publicId', p.public_id,
    'author', p.display_name,
    'name', w.name,
    'exerciseIds', w.exercise_ids,
    'targets', w.exercise_targets,
    'mode', w.timer_mode,
    'durationSeconds', w.duration_seconds,
    'workSeconds', w.work_seconds,
    'restSeconds', w.rest_seconds,
    'rounds', w.rounds,
    'emomPace', w.emom_pace
  )
  from public.saved_workouts w
  join public.account_profiles p on p.owner_id = w.owner_id
  where p.public_id = p_public_id
    and w.id = p_workout_id
    and p_public_id ~ '^[a-z0-9]{12}$';
$$;

revoke all on function public.list_community_workouts() from public, anon, authenticated, service_role;
grant execute on function public.list_community_workouts() to anon, authenticated;

revoke all on function public.read_community_workout(text, uuid) from public, anon, authenticated, service_role;
grant execute on function public.read_community_workout(text, uuid) to anon, authenticated;

notify pgrst, 'reload schema';
