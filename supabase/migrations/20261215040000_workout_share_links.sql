-- Unlisted links. The token is the only way to open one saved workout or one
-- history session. workout_sessions.visibility stays private.
create table public.workout_share_links (
  id bigint generated always as identity primary key,
  token text not null,
  owner_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('saved_workout', 'history_session')),
  saved_workout_id uuid,
  session_id bigint,
  created_at timestamptz not null default now(),
  constraint workout_share_links_token_valid check (token ~ '^[A-Za-z0-9_-]{43}$'),
  constraint workout_share_links_target_valid check (
    (kind = 'saved_workout' and saved_workout_id is not null and session_id is null)
    or (kind = 'history_session' and session_id is not null and saved_workout_id is null)
  ),
  constraint workout_share_links_saved_workout_fkey
    foreign key (owner_id, saved_workout_id) references public.saved_workouts (owner_id, id) on delete cascade,
  constraint workout_share_links_session_fkey
    foreign key (session_id) references public.workout_sessions (id) on delete cascade,
  unique (token)
);

create unique index workout_share_links_one_saved_idx
  on public.workout_share_links (owner_id, saved_workout_id)
  where saved_workout_id is not null;

create unique index workout_share_links_one_session_idx
  on public.workout_share_links (session_id)
  where session_id is not null;

create index workout_share_links_owner_idx on public.workout_share_links (owner_id);

comment on table public.workout_share_links is
  'Private share tokens. Knowing the token opens one item. There is no feed or public profile.';

comment on column public.workout_sessions.visibility is
  'Stays private. Unlisted sharing uses workout_share_links. Clients cannot set this column.';

revoke all on public.workout_share_links from public, anon, authenticated, service_role;
grant select, delete on public.workout_share_links to authenticated;

alter table public.workout_share_links enable row level security;

create policy workout_share_links_read_own on public.workout_share_links
  for select to authenticated
  using (owner_id = (select auth.uid()) and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false');

create policy workout_share_links_delete_own on public.workout_share_links
  for delete to authenticated
  using (owner_id = (select auth.uid()) and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false');

create or replace function public.create_workout_share(
  p_kind text,
  p_saved_workout_id uuid,
  p_session_id bigint
) returns text
language plpgsql
security definer
set search_path = ''
as $share$
declare
  uid uuid := auth.uid();
  existing text;
  minted text;
begin
  if uid is null or coalesce(auth.jwt() ->> 'is_anonymous', 'false') = 'true' then
    raise exception 'sign in required' using errcode = '42501';
  end if;

  if p_kind = 'saved_workout' then
    if p_saved_workout_id is null or p_session_id is not null
      or not exists (
        select 1 from public.saved_workouts
        where owner_id = uid and id = p_saved_workout_id
      ) then
      return null;
    end if;
    select token into existing from public.workout_share_links
      where owner_id = uid and saved_workout_id = p_saved_workout_id;
  elsif p_kind = 'history_session' then
    if p_session_id is null or p_session_id < 1 or p_saved_workout_id is not null
      or not exists (
        select 1 from public.workout_sessions
        where owner_id = uid and id = p_session_id and visibility = 'private'
      ) then
      return null;
    end if;
    select token into existing from public.workout_share_links
      where owner_id = uid and session_id = p_session_id;
  else
    return null;
  end if;

  if existing is not null then
    return existing;
  end if;

  minted := rtrim(translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/', '-_'), '=');
  insert into public.workout_share_links (token, owner_id, kind, saved_workout_id, session_id)
  values (minted, uid, p_kind, p_saved_workout_id, p_session_id);
  return minted;
exception
  when unique_violation then
    select token into existing from public.workout_share_links
      where owner_id = uid
        and (
          (p_kind = 'saved_workout' and saved_workout_id = p_saved_workout_id)
          or (p_kind = 'history_session' and session_id = p_session_id)
        );
    return existing;
end;
$share$;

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

revoke all on function public.create_workout_share(text, uuid, bigint) from public, anon, authenticated, service_role;
grant execute on function public.create_workout_share(text, uuid, bigint) to authenticated;

revoke all on function public.read_workout_share(text) from public, anon, authenticated, service_role;
grant execute on function public.read_workout_share(text) to anon, authenticated;
