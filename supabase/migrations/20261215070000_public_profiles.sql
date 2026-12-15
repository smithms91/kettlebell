-- Public profile identity. Saved workouts and drafts stay on their private tables.
-- Completed sessions can be summarized here. Ended sessions stay off the profile.

alter table public.account_profiles drop constraint account_profile_display_name_valid;
alter table public.account_profiles alter column display_name drop not null;
alter table public.account_profiles add constraint account_profile_display_name_valid check (
  display_name is null or (
    char_length(display_name) between 1 and 48
    and display_name = btrim(display_name)
    and display_name !~ '[[:cntrl:]]'
    and display_name !~ U&'[\202A-\202E\2066-\2069]'
  )
);

alter table public.account_profiles
  add column public_id text,
  add column avatar_url text;

update public.account_profiles
set public_id = substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)
where public_id is null;

alter table public.account_profiles
  alter column public_id set default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  alter column public_id set not null;

alter table public.account_profiles
  add constraint account_profiles_public_id_valid check (public_id ~ '^[a-z0-9]{12}$'),
  add constraint account_profiles_public_id_key unique (public_id),
  add constraint account_profiles_avatar_url_valid check (
    avatar_url is null or (
      char_length(avatar_url) between 12 and 500
      and avatar_url ~ '^https://'
      and avatar_url !~ '[[:space:]]'
    )
  );

comment on table public.account_profiles is
  'Public profile name, picture, and link. Saved workouts and drafts are not stored here.';

create or replace function public.touch_account_profile()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.owner_id := auth.uid();
  new.display_name := nullif(btrim(new.display_name), '');
  new.updated_at := now();
  return new;
end;
$$;

grant insert (public_id, avatar_url) on public.account_profiles to authenticated;
grant update (avatar_url) on public.account_profiles to authenticated;

alter table public.workout_sessions
  add column total_reps integer not null default 0 check (total_reps between 0 and 1000000),
  add column volume_lb integer check (volume_lb is null or volume_lb between 0 and 10000000);

comment on column public.workout_sessions.volume_lb is
  'Pound-volume for this session. Null when the workout had no weight.';

grant insert (total_reps, volume_lb) on public.workout_sessions to authenticated;

create index workout_sessions_completed_idx
  on public.workout_sessions (owner_id, completed_at desc, id desc)
  where outcome = 'completed';

create table public.profile_follows (
  follower_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, profile_id),
  constraint profile_follows_not_self check (follower_id <> profile_id)
);

create index profile_follows_profile_idx on public.profile_follows (profile_id);

revoke all on public.profile_follows from public, anon, authenticated, service_role;
grant select, delete on public.profile_follows to authenticated;
grant insert (profile_id) on public.profile_follows to authenticated;

alter table public.profile_follows enable row level security;

create policy profile_follows_read_own on public.profile_follows
  for select to authenticated
  using (
    follower_id = (select auth.uid())
    and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
  );

create policy profile_follows_insert_own on public.profile_follows
  for insert to authenticated
  with check (
    follower_id = (select auth.uid())
    and follower_id <> profile_id
    and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
  );

create policy profile_follows_delete_own on public.profile_follows
  for delete to authenticated
  using (
    follower_id = (select auth.uid())
    and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
  );

create or replace function public.profile_page(p_public_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  profile public.account_profiles%rowtype;
  viewer uuid := auth.uid();
  anonymous boolean := coalesce(auth.jwt() ->> 'is_anonymous', 'false') = 'true';
  followers integer;
  following_count integer;
  completed_count integer;
  reps integer;
  volume integer;
  recent jsonb;
begin
  if p_public_id is null or p_public_id !~ '^[a-z0-9]{12}$' then
    return null;
  end if;
  select * into profile from public.account_profiles where public_id = p_public_id;
  if not found then
    return null;
  end if;
  if anonymous then
    viewer := null;
  end if;

  select count(*)::int into followers from public.profile_follows where profile_id = profile.owner_id;
  select count(*)::int into following_count from public.profile_follows where follower_id = profile.owner_id;
  select count(*)::int,
         least(10000000, coalesce(sum(total_reps), 0))::int,
         case when count(volume_lb) = 0 then null else least(10000000, coalesce(sum(volume_lb), 0))::int end
    into completed_count, reps, volume
  from public.workout_sessions
  where owner_id = profile.owner_id and outcome = 'completed';

  select coalesce(jsonb_agg(item order by ord), '[]'::jsonb) into recent
  from (
    select jsonb_build_object(
      'name', s.name,
      'elapsedSeconds', s.elapsed_seconds,
      'completedAt', s.completed_at
    ) as item,
    row_number() over (order by s.completed_at desc, s.id desc) as ord
    from public.workout_sessions s
    where s.owner_id = profile.owner_id and s.outcome = 'completed'
    order by s.completed_at desc, s.id desc
    limit 8
  ) listed;

  return jsonb_build_object(
    'publicId', profile.public_id,
    'displayName', profile.display_name,
    'avatarUrl', profile.avatar_url,
    'followers', followers,
    'following', following_count,
    'completed', completed_count,
    'totalReps', reps,
    'volumeLb', volume,
    'isOwner', viewer is not null and viewer = profile.owner_id,
    'viewerFollows', viewer is not null and viewer <> profile.owner_id and exists (
      select 1 from public.profile_follows
      where follower_id = viewer and profile_id = profile.owner_id
    ),
    'recent', recent
  );
end;
$$;

create or replace function public.set_profile_follow(p_public_id text, p_follow boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  profile uuid;
  viewer uuid := auth.uid();
begin
  if viewer is null or coalesce(auth.jwt() ->> 'is_anonymous', 'false') = 'true' then
    raise exception 'Sign in before following.' using errcode = '42501';
  end if;
  if p_public_id is null or p_public_id !~ '^[a-z0-9]{12}$' then
    raise exception 'Profile not found.' using errcode = 'P0002';
  end if;
  select owner_id into profile from public.account_profiles where public_id = p_public_id;
  if profile is null then
    raise exception 'Profile not found.' using errcode = 'P0002';
  end if;
  if profile = viewer then
    raise exception 'You cannot follow your own profile.' using errcode = '42501';
  end if;
  if p_follow then
    insert into public.profile_follows (follower_id, profile_id) values (viewer, profile)
    on conflict do nothing;
  else
    delete from public.profile_follows where follower_id = viewer and profile_id = profile;
  end if;
end;
$$;

revoke all on function public.profile_page(text) from public, anon, authenticated, service_role;
grant execute on function public.profile_page(text) to anon, authenticated;

revoke all on function public.set_profile_follow(text, boolean) from public, anon, authenticated, service_role;
grant execute on function public.set_profile_follow(text, boolean) to authenticated;

notify pgrst, 'reload schema';
