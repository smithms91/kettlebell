-- Authenticated users can only read, create and delete their own named workouts.
-- Persist order and timer settings together. Exercise IDs intentionally survive
-- retirement/unpublication so the builder can flag and repair unavailable items.
create table public.saved_workouts (
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  exercise_ids integer[] not null,
  timer_mode text not null check (timer_mode in ('emom', 'countdown', 'intervals')),
  duration_seconds integer not null check (duration_seconds between 1 and 7200),
  work_seconds integer not null check (work_seconds between 1 and 600),
  rest_seconds integer not null check (rest_seconds between 0 and 600),
  rounds integer not null check (rounds between 1 and 100),
  created_at timestamptz not null default now(),
  primary key (owner_id, id),
  constraint saved_workout_exercises_valid check (
    coalesce(array_ndims(exercise_ids), 1) = 1 and cardinality(exercise_ids) <= 256
    and array_position(exercise_ids, null) is null and 0 < all (exercise_ids)
  ),
  constraint saved_workout_timer_valid check (
    (timer_mode <> 'emom' or (duration_seconds % 60 = 0 and cardinality(exercise_ids) > 0))
    and (timer_mode <> 'intervals' or rounds * greatest(1, cardinality(exercise_ids)) * (work_seconds + rest_seconds) - rest_seconds <= 7200)
  )
);

create index saved_workouts_library_idx on public.saved_workouts (owner_id, created_at desc, id);

revoke all on public.saved_workouts from public, anon, authenticated, service_role;
grant select, delete on public.saved_workouts to authenticated;
grant insert (id, name, exercise_ids, timer_mode, duration_seconds, work_seconds, rest_seconds, rounds)
  on public.saved_workouts to authenticated;

alter table public.saved_workouts enable row level security;

create policy saved_workouts_read_own on public.saved_workouts for select to authenticated
  using (owner_id = (select auth.uid()) and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false');
create policy saved_workouts_create_own on public.saved_workouts for insert to authenticated
  with check (owner_id = (select auth.uid()) and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false');
create policy saved_workouts_delete_own on public.saved_workouts for delete to authenticated
  using (owner_id = (select auth.uid()) and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false');
