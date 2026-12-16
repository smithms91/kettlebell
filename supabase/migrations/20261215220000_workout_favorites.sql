-- Private pointers to the owner's saved workouts and to pre-made workouts.
-- Exercises and reps stay on the workout. A favorite does not store sets or bell weight.

create table public.workout_favorites (
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  kind text not null check (kind in ('saved', 'premade')),
  saved_workout_id uuid,
  premade_slug text,
  created_at timestamptz not null default now(),
  primary key (owner_id, id),
  constraint workout_favorites_target check (
    (
      kind = 'saved'
      and saved_workout_id is not null
      and premade_slug is null
    )
    or (
      kind = 'premade'
      and saved_workout_id is null
      and premade_slug is not null
      and char_length(premade_slug) between 1 and 80
      and premade_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    )
  ),
  constraint workout_favorites_saved_fk
    foreign key (owner_id, saved_workout_id)
    references public.saved_workouts (owner_id, id)
    on delete cascade
);

create unique index workout_favorites_saved_idx
  on public.workout_favorites (owner_id, saved_workout_id)
  where saved_workout_id is not null;

create unique index workout_favorites_premade_idx
  on public.workout_favorites (owner_id, premade_slug)
  where premade_slug is not null;

create index workout_favorites_library_idx
  on public.workout_favorites (owner_id, created_at desc, id);

revoke all on public.workout_favorites from public, anon, authenticated, service_role;
grant select, delete on public.workout_favorites to authenticated;
grant insert (id, kind, saved_workout_id, premade_slug)
  on public.workout_favorites to authenticated;

alter table public.workout_favorites enable row level security;

create policy workout_favorites_read_own on public.workout_favorites
  for select to authenticated
  using (
    owner_id = (select auth.uid())
    and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
  );

create policy workout_favorites_create_own on public.workout_favorites
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
  );

create policy workout_favorites_delete_own on public.workout_favorites
  for delete to authenticated
  using (
    owner_id = (select auth.uid())
    and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
  );

notify pgrst, 'reload schema';
