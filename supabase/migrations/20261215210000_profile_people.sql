-- Guests can open the followers and following lists. Each row is a public
-- profile: picture, name, and public id. Account ids and emails stay off it.

create or replace function public.list_profile_people(p_public_id text, p_relation text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(listed.item order by listed.created_at desc, listed.public_id), '[]'::jsonb)
  from (
    select f.created_at, other.public_id,
      jsonb_build_object(
        'publicId', other.public_id,
        'displayName', public.shown_profile_name(other.owner_id),
        'avatarUrl', other.avatar_url
      ) as item
    from public.account_profiles subject
    join public.profile_follows f
      on (
        (p_relation = 'followers' and f.profile_id = subject.owner_id)
        or (p_relation = 'following' and f.follower_id = subject.owner_id)
      )
    join public.account_profiles other
      on other.owner_id = case
        when p_relation = 'followers' then f.follower_id
        else f.profile_id
      end
    where subject.public_id = p_public_id
      and p_public_id ~ '^[a-z0-9]{12}$'
      and p_relation in ('followers', 'following')
    order by f.created_at desc, other.public_id
    limit 200
  ) listed;
$$;

revoke all on function public.list_profile_people(text, text) from public, anon, authenticated, service_role;
grant execute on function public.list_profile_people(text, text) to anon, authenticated;

notify pgrst, 'reload schema';
