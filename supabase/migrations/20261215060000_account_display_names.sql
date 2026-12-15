-- A display name saved on the signed-in account. It stays private to that
-- account until a public profile exists. Guests cannot read or write it.
create table public.account_profiles (
  owner_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  display_name text not null,
  updated_at timestamptz not null default now(),
  constraint account_profile_display_name_valid check (
    char_length(display_name) between 1 and 48
    and display_name = btrim(display_name)
    and display_name !~ '[[:cntrl:]]'
    and display_name !~ U&'[\202A-\202E\2066-\2069]'
  )
);

comment on table public.account_profiles is
  'Private display name for the signed-in account. Not a public profile.';

create or replace function public.touch_account_profile()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.owner_id := auth.uid();
  new.display_name := btrim(new.display_name);
  new.updated_at := now();
  return new;
end;
$$;

create trigger account_profiles_touch
  before insert or update on public.account_profiles
  for each row execute function public.touch_account_profile();

revoke all on function public.touch_account_profile() from public, anon, authenticated, service_role;
grant execute on function public.touch_account_profile() to authenticated;

revoke all on public.account_profiles from public, anon, authenticated, service_role;
grant select, delete on public.account_profiles to authenticated;
grant insert (display_name) on public.account_profiles to authenticated;
grant update (display_name) on public.account_profiles to authenticated;

alter table public.account_profiles enable row level security;

create policy account_profiles_read_own on public.account_profiles
  for select to authenticated
  using (
    owner_id = (select auth.uid())
    and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
  );

create policy account_profiles_insert_own on public.account_profiles
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
  );

create policy account_profiles_update_own on public.account_profiles
  for update to authenticated
  using (
    owner_id = (select auth.uid())
    and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
  )
  with check (
    owner_id = (select auth.uid())
    and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
  );

create policy account_profiles_delete_own on public.account_profiles
  for delete to authenticated
  using (
    owner_id = (select auth.uid())
    and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
  );

notify pgrst, 'reload schema';
