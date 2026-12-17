-- Let the owner favorite a shared workout from the share page.
create or replace function public.read_workout_share(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $share$
declare
  link public.workout_share_links%rowtype;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43}$' then
    return null;
  end if;
  select * into link from public.workout_share_links where token = p_token;
  if not found then
    return null;
  end if;
  if link.kind = 'saved_workout' then
    return (
      select jsonb_build_object(
        'kind', 'saved_workout',
        'id', workout.id,
        'name', workout.name,
        'timer_mode', workout.timer_mode,
        'duration_seconds', workout.duration_seconds,
        'work_seconds', workout.work_seconds,
        'rest_seconds', workout.rest_seconds,
        'rounds', workout.rounds,
        'emom_pace', workout.emom_pace,
        'exercise_ids', to_jsonb(workout.exercise_ids),
        'exercise_targets', to_jsonb(workout.exercise_targets)
      )
      from public.saved_workouts workout
      where workout.owner_id = link.owner_id and workout.id = link.saved_workout_id
    );
  end if;
  return (
    select jsonb_build_object(
      'kind', 'history_session',
      'name', session.name,
      'source', session.source,
      'outcome', session.outcome,
      'elapsed_seconds', session.elapsed_seconds,
      'completed_at', session.completed_at,
      'timer_mode', session.timer_mode,
      'duration_seconds', session.duration_seconds,
      'work_seconds', session.work_seconds,
      'rest_seconds', session.rest_seconds,
      'rounds', session.rounds,
      'emom_pace', session.emom_pace,
      'exercise_names', to_jsonb(session.exercise_names)
    )
    from public.workout_sessions session
    where session.id = link.session_id
      and session.owner_id = link.owner_id
      and session.visibility = 'private'
  );
end;
$share$;
