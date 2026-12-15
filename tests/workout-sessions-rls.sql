-- Run against an isolated Supabase database with private_workout_sessions applied.
begin;

insert into auth.users (id) values
  ('83fae452-cc92-467c-8a56-20481a113c3a'),
  ('a5d29425-40d0-429c-9cad-b3a4219c6256');

set local role anon;
do $$
begin
  if has_table_privilege('public.workout_sessions', 'SELECT,INSERT,UPDATE,DELETE') then
    raise exception 'Guests must not have table access';
  end if;
  if has_any_column_privilege('public.workout_sessions', 'INSERT,UPDATE') then
    raise exception 'Guests must not have column writes';
  end if;
end
$$;
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"83fae452-cc92-467c-8a56-20481a113c3a","role":"authenticated","is_anonymous":false}';
insert into public.workout_sessions (
  client_id, name, source, exercise_ids, exercise_names, timer_mode, duration_seconds,
  work_seconds, rest_seconds, rounds, emom_pace, outcome, elapsed_seconds
) values (
  '820987e4-f48c-4a85-bb9b-0f3777140001', 'Private session', 'custom', '{44,5}', '{"Swing","Squat"}',
  'emom', 120, 30, 0, 1, 'reps', 'completed', 120
);
do $$
begin
  if (select visibility from public.workout_sessions where owner_id = auth.uid()) <> 'private' then
    raise exception 'New sessions must stay private';
  end if;
  begin
    insert into public.workout_sessions (
      owner_id, client_id, name, source, exercise_ids, exercise_names, timer_mode, duration_seconds,
      work_seconds, rest_seconds, rounds, emom_pace, outcome, elapsed_seconds
    ) values (
      'a5d29425-40d0-429c-9cad-b3a4219c6256', '820987e4-f48c-4a85-bb9b-0f3777140002', 'Spoof', 'custom',
      '{}', '{}', 'countdown', 90, 30, 0, 1, 'reps', 'ended', 10
    );
    raise exception 'Supplied owner must be forbidden';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.workout_sessions (
      client_id, name, source, exercise_ids, exercise_names, timer_mode, duration_seconds,
      work_seconds, rest_seconds, rounds, emom_pace, outcome, elapsed_seconds, visibility
    ) values (
      '820987e4-f48c-4a85-bb9b-0f3777140003', 'Public', 'sample', '{}', '{}', 'countdown', 90, 30, 0, 1,
      'reps', 'completed', 90, 'public'
    );
    raise exception 'Clients must not set visibility';
  exception when insufficient_privilege then null;
  end;
end
$$;

set local request.jwt.claims = '{"sub":"a5d29425-40d0-429c-9cad-b3a4219c6256","role":"authenticated","is_anonymous":false}';
do $$
declare affected integer;
begin
  if exists (select 1 from public.workout_sessions) then
    raise exception 'Another account must not see the session';
  end if;
  delete from public.workout_sessions where client_id = '820987e4-f48c-4a85-bb9b-0f3777140001';
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'Another account must not delete the session'; end if;
end
$$;

set local request.jwt.claims = '{"sub":"83fae452-cc92-467c-8a56-20481a113c3a","role":"authenticated","is_anonymous":false}';
do $$
declare affected integer;
begin
  delete from public.workout_sessions where client_id = '820987e4-f48c-4a85-bb9b-0f3777140001';
  get diagnostics affected = row_count;
  if affected <> 1 then raise exception 'The owner can delete their own session'; end if;
end
$$;
rollback;
