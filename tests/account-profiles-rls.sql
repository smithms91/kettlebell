-- Run against an isolated Supabase database with account_display_names applied.
begin;

insert into auth.users (id) values
  ('83fae452-cc92-467c-8a56-20481a113c3a'),
  ('a5d29425-40d0-429c-9cad-b3a4219c6256');

do $$
begin
  if has_table_privilege('anon', 'public.account_profiles', 'SELECT')
    or has_table_privilege('anon', 'public.account_profiles', 'INSERT')
    or has_table_privilege('service_role', 'public.account_profiles', 'SELECT')
    or has_table_privilege('service_role', 'public.account_profiles', 'INSERT')
    or has_table_privilege('service_role', 'public.account_profiles', 'UPDATE')
    or has_table_privilege('service_role', 'public.account_profiles', 'DELETE')
  then
    raise exception 'Guests and the service role must not touch display names';
  end if;
  if not has_column_privilege('authenticated', 'public.account_profiles', 'display_name', 'INSERT')
    or not has_column_privilege('authenticated', 'public.account_profiles', 'display_name', 'UPDATE')
    or has_column_privilege('authenticated', 'public.account_profiles', 'owner_id', 'INSERT')
    or has_column_privilege('authenticated', 'public.account_profiles', 'owner_id', 'UPDATE')
  then
    raise exception 'Clients may change only their display name';
  end if;
end
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"83fae452-cc92-467c-8a56-20481a113c3a","role":"authenticated","is_anonymous":false}';
insert into public.account_profiles (display_name) values ('  Coach Mike  ');
do $$
begin
  if (select display_name from public.account_profiles) <> 'Coach Mike' then
    raise exception 'The signed-in account must keep its trimmed display name';
  end if;
  if (select owner_id from public.account_profiles) <> auth.uid() then
    raise exception 'The display name must belong to the signed-in account';
  end if;
  begin
    insert into public.account_profiles (owner_id, display_name)
    values ('a5d29425-40d0-429c-9cad-b3a4219c6256', 'Spoof');
    raise exception 'The owner cannot be chosen by the client';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.account_profiles set display_name = repeat('n', 49);
    raise exception 'A display name over 48 characters must be rejected';
  exception when check_violation then null;
  end;
end
$$;

update public.account_profiles set display_name = 'Mike';
do $$
begin
  if (select display_name from public.account_profiles) <> 'Mike' then
    raise exception 'The signed-in account must be able to change the name';
  end if;
end
$$;

set local request.jwt.claims = '{"sub":"a5d29425-40d0-429c-9cad-b3a4219c6256","role":"authenticated","is_anonymous":false}';
insert into public.account_profiles (display_name) values ('Other');
do $$
declare affected integer;
begin
  if (select display_name from public.account_profiles) <> 'Other' then
    raise exception 'Another account must see only its own display name';
  end if;
  update public.account_profiles set display_name = 'Taken' where owner_id <> auth.uid();
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'Another account must not change the name'; end if;
  delete from public.account_profiles where owner_id <> auth.uid();
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'Another account must not remove the name'; end if;
end
$$;

set local request.jwt.claims = '{"sub":"83fae452-cc92-467c-8a56-20481a113c3a","role":"authenticated","is_anonymous":false}';
do $$
begin
  if (select display_name from public.account_profiles) <> 'Mike' then
    raise exception 'The first account must still see only its own name';
  end if;
end
$$;

set local request.jwt.claims = '{"sub":"83fae452-cc92-467c-8a56-20481a113c3a","role":"authenticated","is_anonymous":true}';
do $$
declare affected integer;
begin
  if exists (select 1 from public.account_profiles) then
    raise exception 'An anonymous session must not read the display name';
  end if;
  update public.account_profiles set display_name = 'Hidden';
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'An anonymous session must not change the display name'; end if;
end
$$;

set local request.jwt.claims = '{"sub":"83fae452-cc92-467c-8a56-20481a113c3a","role":"authenticated","is_anonymous":false}';
delete from public.account_profiles;
do $$
begin
  if exists (select 1 from public.account_profiles) then
    raise exception 'The signed-in account must be able to clear the display name';
  end if;
end
$$;

rollback;
