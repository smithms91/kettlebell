-- Public counts of pre-made favorites. Rows stay private.
-- The result is a slug and a number of people. It has no account id.

create index workout_favorites_premade_count_idx
  on public.workout_favorites (premade_slug)
  where kind = 'premade';

create or replace function public.premade_favorite_counts()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object('slug', counted.premade_slug, 'count', counted.favorite_count)
      order by counted.premade_slug
    ),
    '[]'::jsonb
  )
  from (
    select f.premade_slug, count(*)::integer as favorite_count
    from public.workout_favorites f
    where f.kind = 'premade'
      and f.premade_slug is not null
    group by f.premade_slug
  ) counted;
$$;

revoke all on function public.premade_favorite_counts() from public, anon, authenticated, service_role;
grant execute on function public.premade_favorite_counts() to anon, authenticated;

notify pgrst, 'reload schema';
