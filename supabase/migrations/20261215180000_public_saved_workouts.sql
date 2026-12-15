-- A saved workout stays private until its owner marks it public.
-- Public workouts show the display name, or the sign-in name when that is blank.

alter table public.saved_workouts
  add column is_public boolean not null default false;

grant insert (is_public) on public.saved_workouts to authenticated;
grant update (is_public) on public.saved_workouts to authenticated;

create policy saved_workouts_update_visibility on public.saved_workouts
  for update to authenticated
  using (
    owner_id = (select auth.uid())
    and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
  )
  with check (
    owner_id = (select auth.uid())
    and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
  );

create or replace function public.shown_profile_name(p_owner_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  shown text;
  account_name text;
begin
  select display_name into shown
  from public.account_profiles
  where owner_id = p_owner_id;
  if shown is not null then
    return shown;
  end if;

  select coalesce(
    nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(u.raw_user_meta_data ->> 'name'), '')
  )
  into account_name
  from auth.users u
  where u.id = p_owner_id;
  if account_name is null then
    return null;
  end if;

  account_name := regexp_replace(account_name, '[[:space:]]+', ' ', 'g');
  if char_length(account_name) between 1 and 80
    and account_name !~ '[[:cntrl:]]'
    and account_name !~ U&'[\202A-\202E\2066-\2069]' then
    return account_name;
  end if;
  return null;
end;
$$;

revoke all on function public.shown_profile_name(uuid) from public, anon, authenticated;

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
        'author', public.shown_profile_name(w.owner_id),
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
    where w.is_public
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
    'author', public.shown_profile_name(w.owner_id),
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
    and w.is_public
    and p_public_id ~ '^[a-z0-9]{12}$';
$$;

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
        'name', w.name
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

revoke all on function public.list_community_workouts() from public, anon, authenticated, service_role;
grant execute on function public.list_community_workouts() to anon, authenticated;

revoke all on function public.read_community_workout(text, uuid) from public, anon, authenticated, service_role;
grant execute on function public.read_community_workout(text, uuid) to anon, authenticated;

revoke all on function public.list_profile_workouts(text) from public, anon, authenticated, service_role;
grant execute on function public.list_profile_workouts(text) to anon, authenticated;

notify pgrst, 'reload schema';
