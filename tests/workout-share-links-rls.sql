-- Run against an isolated Supabase database with workout_share_links applied.
-- Do not run this on production: it inserts auth users and rolls them back.
begin;

insert into auth.users (id) values
  ('83fae452-cc92-467c-8a56-20481a113c3a'),
  ('a5d29425-40d0-429c-9cad-b3a4219c6256');

set local role anon;
do $$
begin
  if has_table_privilege('public.workout_share_links', 'SELECT,INSERT,UPDATE,DELETE') then
    raise exception 'Guests must not have table access';
  end if;
  if has_function_privilege('public.create_workout_share(text, uuid, bigint)', 'EXECUTE') then
    raise exception 'Guests must not create share links';
  end if;
  if not has_function_privilege('public.read_workout_share(text)', 'EXECUTE') then
    raise exception 'Guests open a link by its token';
  end if;
  if public.read_workout_share('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQ') is not null then
    raise exception 'An unknown token opens nothing';
  end if;
end
$$;
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"83fae452-cc92-467c-8a56-20481a113c3a","role":"authenticated","is_anonymous":false}';
insert into public.saved_workouts (
  id, name, exercise_ids, exercise_targets, timer_mode, duration_seconds, work_seconds, rest_seconds, rounds, emom_pace
) values (
  '820987e4-f48c-4a85-bb9b-0f3777140001', 'Private save', '{5}', '{10 reps}', 'countdown', 90, 30, 60, 3, 'reps'
);
insert into public.workout_sessions (
  client_id, name, source, exercise_ids, exercise_names, timer_mode, duration_seconds,
  work_seconds, rest_seconds, rounds, emom_pace, outcome, elapsed_seconds
) values (
  '820987e4-f48c-4a85-bb9b-0f3777140002', 'Private session', 'custom', '{5}', '{"Swing"}',
  'countdown', 90, 30, 60, 3, 'reps', 'completed', 90
);

do $$
declare
  workout_token text;
  session_token text;
  shared jsonb;
begin
  workout_token := public.create_workout_share('saved_workout', '820987e4-f48c-4a85-bb9b-0f3777140001', null);
  session_token := public.create_workout_share('history_session', null, (select id from public.workout_sessions where owner_id = auth.uid()));
  if workout_token is null or session_token is null or workout_token = session_token then
    raise exception 'Each owned item gets its own token';
  end if;
  if public.create_workout_share('saved_workout', '820987e4-f48c-4a85-bb9b-0f3777140001', null) <> workout_token then
    raise exception 'Sharing again returns the same token';
  end if;
  if (select visibility from public.workout_sessions where owner_id = auth.uid()) <> 'private' then
    raise exception 'Sharing must leave the session private';
  end if;
  shared := public.read_workout_share(workout_token);
  if shared ->> 'name' <> 'Private save' or shared ? 'owner_id' then
    raise exception 'A link opens the workout without the owner';
  end if;
  if public.create_workout_share('saved_workout', 'a5d29425-40d0-429c-9cad-b3a4219c6256', null) is not null then
    raise exception 'A missing workout cannot be shared';
  end if;
end
$$;

set local request.jwt.claims = '{"sub":"a5d29425-40d0-429c-9cad-b3a4219c6256","role":"authenticated","is_anonymous":false}';
do $$
declare affected integer;
begin
  if exists (select 1 from public.workout_share_links) then
    raise exception 'Another account must not see share tokens';
  end if;
  if public.create_workout_share('saved_workout', '820987e4-f48c-4a85-bb9b-0f3777140001', null) is not null then
    raise exception 'Another account cannot share this workout';
  end if;
  delete from public.workout_share_links;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'Another account must not delete the link'; end if;
end
$$;

reset role;
create temp table share_probe (token text);
grant select on share_probe to anon;
insert into share_probe
select token from public.workout_share_links
where saved_workout_id = '820987e4-f48c-4a85-bb9b-0f3777140001';
set local role anon;
do $$
begin
  if public.read_workout_share((select token from share_probe)) ->> 'name' <> 'Private save' then
    raise exception 'A guest with the token can open the workout';
  end if;
end
$$;
reset role;

rollback;
