-- Profile workout cards include the exercises and reps, not only the name.

create or replace function public.list_profile_workouts(p_public_id text)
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
        'name', w.name,
        'exerciseIds', w.exercise_ids,
        'targets', w.exercise_targets,
        'mode', w.timer_mode,
        'workSeconds', w.work_seconds,
        'restSeconds', w.rest_seconds,
        'rounds', w.rounds
      ) as item
    from public.saved_workouts w
    join public.account_profiles p on p.owner_id = w.owner_id
    where p.public_id = p_public_id
      and p_public_id ~ '^[a-z0-9]{12}$'
      and w.is_public
    order by w.created_at desc, w.id
    limit 24
  ) listed;
$$;

revoke all on function public.list_profile_workouts(text) from public, anon, authenticated, service_role;
grant execute on function public.list_profile_workouts(text) to anon, authenticated;

notify pgrst, 'reload schema';
