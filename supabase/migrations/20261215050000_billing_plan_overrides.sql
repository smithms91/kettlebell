-- Admin Premium preview. One row, one account. Stripe webhooks write
-- billing_subscriptions only and are not granted access here, so a later
-- subscription event cannot turn this switch off or on.
create table public.billing_plan_overrides (
  owner_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  premium boolean not null,
  updated_at timestamptz not null default now(),
  constraint billing_plan_overrides_admin_only check (
    owner_id = 'a5a9457b-3d85-45fb-93b6-a27dd0d829f9'::uuid
  )
);

comment on table public.billing_plan_overrides is
  'Admin premium preview. Stripe subscription saves must not read or write this table.';

comment on function public.save_billing_subscription(uuid, text, text, text, text, timestamptz, timestamptz) is
  'Writes Stripe subscription fields only. It does not read or write billing_plan_overrides.';

create or replace function public.touch_billing_plan_override()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.owner_id := auth.uid();
  new.updated_at := now();
  return new;
end;
$$;

create trigger billing_plan_overrides_touch
  before insert or update on public.billing_plan_overrides
  for each row execute function public.touch_billing_plan_override();

revoke all on function public.touch_billing_plan_override() from public, anon, authenticated, service_role;
grant execute on function public.touch_billing_plan_override() to authenticated;

revoke all on public.billing_plan_overrides from public, anon, authenticated, service_role;
grant select on public.billing_plan_overrides to authenticated;
grant insert (premium) on public.billing_plan_overrides to authenticated;
grant update (premium) on public.billing_plan_overrides to authenticated;

alter table public.billing_plan_overrides enable row level security;

create policy billing_plan_overrides_read_own on public.billing_plan_overrides
  for select to authenticated
  using (
    owner_id = (select auth.uid())
    and owner_id = 'a5a9457b-3d85-45fb-93b6-a27dd0d829f9'::uuid
    and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
  );

create policy billing_plan_overrides_insert_own on public.billing_plan_overrides
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and owner_id = 'a5a9457b-3d85-45fb-93b6-a27dd0d829f9'::uuid
    and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
  );

create policy billing_plan_overrides_update_own on public.billing_plan_overrides
  for update to authenticated
  using (
    owner_id = (select auth.uid())
    and owner_id = 'a5a9457b-3d85-45fb-93b6-a27dd0d829f9'::uuid
    and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
  )
  with check (
    owner_id = (select auth.uid())
    and owner_id = 'a5a9457b-3d85-45fb-93b6-a27dd0d829f9'::uuid
    and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
  );

notify pgrst, 'reload schema';
