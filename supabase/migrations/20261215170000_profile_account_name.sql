-- Public profiles show a saved display name. When that is empty, they show
-- the account name from sign-in. Email and other account fields stay private.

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
  premium boolean := false;
  account_name text;
  shown_name text;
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

  select coalesce(
    nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(u.raw_user_meta_data ->> 'name'), '')
  )
  into account_name
  from auth.users u
  where u.id = profile.owner_id;

  shown_name := profile.display_name;
  if shown_name is null and account_name is not null then
    account_name := regexp_replace(account_name, '[[:space:]]+', ' ', 'g');
    if char_length(account_name) between 1 and 80
      and account_name !~ '[[:cntrl:]]'
      and account_name !~ U&'[\202A-\202E\2066-\2069]' then
      shown_name := account_name;
    end if;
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

  select coalesce(b.premium, false)
    into premium
  from public.billing_subscriptions b
  where b.owner_id = profile.owner_id;
  if not found then
    premium := false;
  end if;
  if not premium then
    select exists (
      select 1 from public.billing_plan_overrides o
      where o.owner_id = profile.owner_id and o.premium
    ) into premium;
  end if;

  return jsonb_build_object(
    'publicId', profile.public_id,
    'displayName', shown_name,
    'avatarUrl', profile.avatar_url,
    'followers', followers,
    'following', following_count,
    'completed', completed_count,
    'totalReps', reps,
    'volumeLb', volume,
    'premium', premium,
    'isOwner', viewer is not null and viewer = profile.owner_id,
    'viewerFollows', viewer is not null and viewer <> profile.owner_id and exists (
      select 1 from public.profile_follows
      where follower_id = viewer and profile_id = profile.owner_id
    ),
    'recent', recent
  );
end;
$$;

notify pgrst, 'reload schema';
