-- Run against an isolated Supabase database with billing_plan_overrides applied.
begin;

insert into auth.users (id) values
  ('a5a9457b-3d85-45fb-93b6-a27dd0d829f9'),
  ('83fae452-cc92-467c-8a56-20481a113c3a');

do $$
begin
  if has_table_privilege('anon', 'public.billing_plan_overrides', 'SELECT')
    or has_table_privilege('anon', 'public.billing_plan_overrides', 'INSERT')
    or has_table_privilege('service_role', 'public.billing_plan_overrides', 'SELECT')
    or has_table_privilege('service_role', 'public.billing_plan_overrides', 'INSERT')
    or has_table_privilege('service_role', 'public.billing_plan_overrides', 'UPDATE')
    or has_table_privilege('service_role', 'public.billing_plan_overrides', 'DELETE')
  then
    raise exception 'Guests and the Stripe webhook role must not touch the preview';
  end if;
  if has_table_privilege('authenticated', 'public.billing_plan_overrides', 'DELETE') then
    raise exception 'The preview row must not be deletable by clients';
  end if;
  if not has_column_privilege('authenticated', 'public.billing_plan_overrides', 'premium', 'INSERT')
    or not has_column_privilege('authenticated', 'public.billing_plan_overrides', 'premium', 'UPDATE')
    or has_column_privilege('authenticated', 'public.billing_plan_overrides', 'owner_id', 'INSERT')
    or has_column_privilege('authenticated', 'public.billing_plan_overrides', 'owner_id', 'UPDATE')
  then
    raise exception 'Clients may change only the premium flag';
  end if;
end
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"a5a9457b-3d85-45fb-93b6-a27dd0d829f9","role":"authenticated","is_anonymous":false}';
insert into public.billing_plan_overrides (premium) values (true);
do $$
begin
  if (select premium from public.billing_plan_overrides) is not true then
    raise exception 'The admin account must be able to turn Premium on';
  end if;
  if (select owner_id from public.billing_plan_overrides) <> auth.uid() then
    raise exception 'The preview row must belong to the signed-in admin';
  end if;
  begin
    insert into public.billing_plan_overrides (owner_id, premium)
    values ('83fae452-cc92-467c-8a56-20481a113c3a', false);
    raise exception 'The owner cannot be chosen by the client';
  exception when insufficient_privilege then null;
  end;
end
$$;

update public.billing_plan_overrides set premium = false;
do $$
begin
  if (select premium from public.billing_plan_overrides) is not false then
    raise exception 'The admin account must be able to turn Premium off';
  end if;
end
$$;

set local request.jwt.claims = '{"sub":"83fae452-cc92-467c-8a56-20481a113c3a","role":"authenticated","is_anonymous":false}';
do $$
declare affected integer;
begin
  if exists (select 1 from public.billing_plan_overrides) then
    raise exception 'Another account must not see the preview';
  end if;
  begin
    insert into public.billing_plan_overrides (premium) values (true);
    raise exception 'Another account must not create a preview';
  exception when insufficient_privilege or check_violation then null;
  end;
  update public.billing_plan_overrides set premium = true;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'Another account must not change the preview'; end if;
end
$$;

set local request.jwt.claims = '{"sub":"a5a9457b-3d85-45fb-93b6-a27dd0d829f9","role":"authenticated","is_anonymous":true}';
do $$
begin
  begin
    insert into public.billing_plan_overrides (premium) values (true);
    raise exception 'An anonymous session must not set the preview';
  exception when insufficient_privilege or check_violation then null;
  end;
  if exists (select 1 from public.billing_plan_overrides) then
    raise exception 'An anonymous session must not read the preview';
  end if;
end
$$;

set local role service_role;
do $$
begin
  begin
    update public.billing_plan_overrides set premium = true;
    raise exception 'The Stripe webhook role must not write the preview';
  exception when insufficient_privilege then null;
  end;
end
$$;

rollback;
