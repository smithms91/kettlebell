-- Run against an isolated Supabase database with public_profiles applied.
begin;

insert into auth.users (id) values
  ('83fae452-cc92-467c-8a56-20481a113c3a'),
  ('a5d29425-40d0-429c-9cad-b3a4219c6256');

do $$
begin
  if has_table_privilege('anon', 'public.account_profiles', 'SELECT')
    or has_table_privilege('anon', 'public.profile_follows', 'SELECT')
    or has_table_privilege('anon', 'public.workout_sessions', 'SELECT')
    or has_table_privilege('service_role', 'public.account_profiles', 'SELECT')
    or has_table_privilege('service_role', 'public.profile_follows', 'SELECT')
    or has_function_privilege('anon', 'public.set_profile_follow(text, boolean)', 'EXECUTE')
    or has_function_privilege('service_role', 'public.profile_page(text)', 'EXECUTE')
    or has_function_privilege('service_role', 'public.set_profile_follow(text, boolean)', 'EXECUTE')
  then
    raise exception 'Guests and the service role must not read private rows or follow';
  end if;
  if not has_function_privilege('anon', 'public.profile_page(text)', 'EXECUTE')
    or not has_function_privilege('authenticated', 'public.profile_page(text)', 'EXECUTE')
    or not has_function_privilege('authenticated', 'public.set_profile_follow(text, boolean)', 'EXECUTE')
  then
    raise exception 'Guests can read one profile, and signed-in accounts can follow';
  end if;
  if has_column_privilege('authenticated', 'public.account_profiles', 'public_id', 'UPDATE')
    or not has_column_privilege('authenticated', 'public.account_profiles', 'public_id', 'INSERT')
    or not has_column_privilege('authenticated', 'public.workout_sessions', 'total_reps', 'INSERT')
    or not has_column_privilege('authenticated', 'public.workout_sessions', 'volume_lb', 'INSERT')
  then
    raise exception 'Profile links stay fixed, and session totals can be stored once';
  end if;
end
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"83fae452-cc92-467c-8a56-20481a113c3a","role":"authenticated","is_anonymous":false}';
insert into public.account_profiles (display_name, public_id) values ('Mike', 'aaaaaaaaaaaa');

set local request.jwt.claims = '{"sub":"a5d29425-40d0-429c-9cad-b3a4219c6256","role":"authenticated","is_anonymous":false}';
insert into public.account_profiles (display_name, public_id) values ('Buddy', 'bbbbbbbbbbbb');
insert into public.workout_sessions (
  client_id, name, source, timer_mode, duration_seconds, work_seconds, rest_seconds,
  rounds, emom_pace, outcome, elapsed_seconds, total_reps, volume_lb
) values
  ('11111111-1111-4111-8111-111111111111', 'Swing', 'custom', 'countdown', 60, 30, 10, 1, 'reps', 'completed', 60, 12, 300),
  ('22222222-2222-4222-8222-222222222222', 'Stopped', 'custom', 'countdown', 60, 30, 10, 1, 'reps', 'ended', 10, 999, 999);

set local request.jwt.claims = '{"sub":"83fae452-cc92-467c-8a56-20481a113c3a","role":"authenticated","is_anonymous":false}';
select public.set_profile_follow('bbbbbbbbbbbb', true);
do $$
begin
  perform public.set_profile_follow('aaaaaaaaaaaa', true);
  raise exception 'An account must not follow itself';
exception when insufficient_privilege then null;
end
$$;

set local request.jwt.claims = '{"sub":"a5d29425-40d0-429c-9cad-b3a4219c6256","role":"authenticated","is_anonymous":false}';
do $$
declare affected integer;
begin
  delete from public.profile_follows where follower_id <> auth.uid();
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'Only the follower can remove a follow'; end if;
end
$$;

set local request.jwt.claims = '{"role":"anon"}';
set local role anon;
do $$
declare page jsonb := public.profile_page('bbbbbbbbbbbb');
begin
  if page ? 'email' or page ? 'owner_id' or page ? 'currentPeriodEnd' or page ? 'cancelAtPeriodEnd' then
    raise exception 'A public profile must not include the account or billing dates';
  end if;
  if not (page ? 'premium') or (page ->> 'premium')::boolean then
    raise exception 'This profile should show Premium as off';
  end if;
  if (page ->> 'displayName') <> 'Buddy'
    or (page ->> 'followers')::int <> 1
    or (page ->> 'completed')::int <> 1
    or (page ->> 'totalReps')::int <> 12
    or (page ->> 'volumeLb')::int <> 300
    or jsonb_array_length(page -> 'recent') <> 1
    or (page ->> 'isOwner')::boolean
  then
    raise exception 'Guests should see completed workouts only';
  end if;
  if public.profile_page('aaaaaaaaaaaa') ->> 'volumeLb' is not null then
    raise exception 'Volume stays hidden when no workout has weight';
  end if;
  begin
    perform public.set_profile_follow('bbbbbbbbbbbb', false);
    raise exception 'A guest must not follow';
  exception when insufficient_privilege then null;
  end;
end
$$;

rollback;
