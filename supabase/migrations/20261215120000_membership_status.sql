-- Premium status for the signed-in member, and a public star on their profile.
-- Renewal and cancellation dates stay on the owner's own row. The public
-- profile only receives a boolean.

alter table public.billing_subscriptions
  add column cancel_at_period_end boolean not null default false,
  add column premium boolean not null default false;

update public.billing_subscriptions
set premium = true
where status in ('active', 'trialing')
  and price_id is not null;

drop function public.save_billing_subscription(uuid, text, text, text, text, timestamptz, timestamptz);

create function public.save_billing_subscription(
  p_owner_id uuid,
  p_customer_id text,
  p_subscription_id text,
  p_status text,
  p_price_id text,
  p_period_end timestamptz,
  p_cancel_at_period_end boolean,
  p_premium boolean,
  p_event_created timestamptz
) returns void
language plpgsql
set search_path = ''
as $$
begin
  insert into public.billing_subscriptions (
    owner_id, stripe_customer_id, stripe_subscription_id, status, price_id,
    current_period_end, cancel_at_period_end, premium, event_created, updated_at
  ) values (
    p_owner_id, p_customer_id, p_subscription_id, p_status, p_price_id,
    p_period_end, p_cancel_at_period_end, p_premium, p_event_created, now()
  )
  on conflict (owner_id) do update set
    stripe_customer_id = excluded.stripe_customer_id,
    stripe_subscription_id = excluded.stripe_subscription_id,
    status = excluded.status,
    price_id = excluded.price_id,
    current_period_end = excluded.current_period_end,
    cancel_at_period_end = excluded.cancel_at_period_end,
    premium = excluded.premium,
    event_created = excluded.event_created,
    updated_at = now()
  where public.billing_subscriptions.event_created <= excluded.event_created;
end;
$$;

comment on function public.save_billing_subscription(uuid, text, text, text, text, timestamptz, boolean, boolean, timestamptz) is
  'Writes Stripe subscription fields only. It does not read or write billing_plan_overrides.';

revoke all on function public.save_billing_subscription(uuid, text, text, text, text, timestamptz, boolean, boolean, timestamptz) from public, anon, authenticated;
grant execute on function public.save_billing_subscription(uuid, text, text, text, text, timestamptz, boolean, boolean, timestamptz) to service_role;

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
    'displayName', profile.display_name,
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
