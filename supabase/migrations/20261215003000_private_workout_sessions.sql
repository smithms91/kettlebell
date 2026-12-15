-- Private log of finished and ended sessions. visibility stays private until
-- sharing and profiles exist; clients are not granted a way to change it.
create table public.workout_sessions (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  source text not null check (source in ('sample', 'custom')),
  exercise_ids integer[] not null default '{}',
  exercise_names text[] not null default '{}',
  timer_mode text not null check (timer_mode in ('emom', 'countdown', 'intervals', 'stopwatch')),
  duration_seconds integer not null check (duration_seconds between 0 and 7200),
  work_seconds integer not null check (work_seconds between 1 and 600),
  rest_seconds integer not null check (rest_seconds between 0 and 600),
  rounds integer not null check (rounds between 1 and 100),
  emom_pace text not null check (emom_pace in ('reps', 'full_minute')),
  outcome text not null check (outcome in ('completed', 'ended')),
  elapsed_seconds integer not null check (elapsed_seconds between 0 and 86400),
  visibility text not null default 'private' check (visibility in ('private', 'unlisted', 'public')),
  completed_at timestamptz not null default now(),
  unique (owner_id, client_id),
  constraint workout_session_exercises_valid check (
    coalesce(array_ndims(exercise_ids), 1) = 1
    and cardinality(exercise_ids) <= 256
    and array_position(exercise_ids, null) is null
    and 0 < all (exercise_ids)
    and coalesce(array_ndims(exercise_names), 1) = 1
    and cardinality(exercise_names) <= 256
    and array_position(exercise_names, null) is null
    and octet_length(exercise_names::text) <= 32768
    and (cardinality(exercise_ids) = 0 or cardinality(exercise_ids) = cardinality(exercise_names))
  ),
  constraint workout_session_timer_valid check (
    (timer_mode <> 'emom' or (duration_seconds >= 60 and duration_seconds % 60 = 0 and cardinality(exercise_names) > 0))
    and (timer_mode <> 'countdown' or duration_seconds >= 1)
    and (timer_mode <> 'stopwatch' or duration_seconds = 0)
    and (timer_mode <> 'intervals' or (
      duration_seconds = rounds * greatest(1, cardinality(exercise_names)) * (work_seconds + rest_seconds) - rest_seconds
      and duration_seconds <= 7200
    ))
  )
);

comment on column public.workout_sessions.visibility is
  'private today. unlisted and public are reserved for sharing and profiles; inserts cannot set this column.';

create index workout_sessions_recent_idx on public.workout_sessions (owner_id, completed_at desc, id);

revoke all on public.workout_sessions from public, anon, authenticated, service_role;
grant select, delete on public.workout_sessions to authenticated;
grant insert (
  client_id, name, source, exercise_ids, exercise_names, timer_mode, duration_seconds,
  work_seconds, rest_seconds, rounds, emom_pace, outcome, elapsed_seconds
) on public.workout_sessions to authenticated;

alter table public.workout_sessions enable row level security;

create policy workout_sessions_read_own on public.workout_sessions for select to authenticated
  using (owner_id = (select auth.uid()) and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false');
create policy workout_sessions_create_own on public.workout_sessions for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and visibility = 'private'
    and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
  );
create policy workout_sessions_delete_own on public.workout_sessions for delete to authenticated
  using (owner_id = (select auth.uid()) and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false');
