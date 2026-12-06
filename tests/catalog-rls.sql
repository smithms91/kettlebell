-- Run only against a local test DB after importing the 60 candidates.
-- All synthetic changes happen in this transaction and roll back.
\set ON_ERROR_STOP on
begin;

do $$
begin
  if (select count(*) from catalog_private.exercise_review) <> 60 then
    raise exception 'expected 60 private source rows';
  end if;
  if (select count(*) from public.catalog_exercises where publication_status = 'candidate') <> 60
    or exists (select 1 from public.catalog_exercises where publication_status = 'published') then
    raise exception 'expected an unpublished test catalog';
  end if;

  begin
    update public.catalog_exercises set publication_status = 'published', published_at = now() where id = 1;
    raise exception 'unexpected publication without content';
  exception when check_violation then
    null;
  end;
end;
$$;

update public.catalog_exercises
set name = 'Synthetic local review probe', summary = 'Synthetic local test only', cues = 'Synthetic local test only',
    publication_status = 'published', published_at = now()
where id in (1, 60);

insert into public.catalog_facets (kind, facet_key, label) values ('alias', 'private test alias', 'Private test alias');
insert into public.catalog_exercise_facets (exercise_id, facet_id)
select 44, id from public.catalog_facets where kind = 'alias' and facet_key = 'private test alias';

set local role anon;
do $$
begin
  if (select array_agg(id order by id) from public.catalog_exercises) is distinct from array[1, 60] then
    raise exception 'anon exercise visibility is incorrect';
  end if;
  if not exists (select 1 from public.catalog_facets where kind = 'category' and facet_key = 'lower body')
    or exists (select 1 from public.catalog_facets where facet_key in ('private test alias', 'figure skating'))
    or exists (select 1 from public.catalog_exercise_facets where exercise_id not in (1, 60)) then
    raise exception 'anon facet/link visibility is incorrect';
  end if;

  begin
    perform raw_row from catalog_private.exercise_review;
    raise exception 'anon can read private review provenance';
  exception when insufficient_privilege then
    null;
  end;
  begin
    update public.catalog_exercises set name = 'bad write' where id = 1;
    raise exception 'anon can write catalog';
  exception when insufficient_privilege then
    null;
  end;
  begin
    insert into public.catalog_facets (kind, facet_key, label) values ('alias', 'bad write', 'bad write');
    raise exception 'anon can write facets';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;

reset role;
set local role authenticated;
do $$
begin
  if (select array_agg(id order by id) from public.catalog_exercises) is distinct from array[1, 60]
    or exists (select 1 from public.catalog_exercise_facets where exercise_id not in (1, 60))
    or exists (select 1 from public.catalog_facets where facet_key in ('private test alias', 'figure skating')) then
    raise exception 'authenticated role can see unpublished data';
  end if;

  begin
    perform raw_row from catalog_private.exercise_review;
    raise exception 'authenticated role can read private review provenance';
  exception when insufficient_privilege then
    null;
  end;
  begin
    delete from public.catalog_exercise_facets where exercise_id = 1;
    raise exception 'authenticated role can change catalog links';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;

reset role;
do $$
declare
  role_name name;
  table_name regclass;
begin
  foreach role_name in array array['anon', 'authenticated', 'service_role']::name[] loop
    foreach table_name in array array['public.catalog_exercises', 'public.catalog_facets', 'public.catalog_exercise_facets']::regclass[] loop
      if has_table_privilege(role_name, table_name, 'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') then
        raise exception 'unexpected catalog privileges for % on %', role_name, table_name;
      end if;
    end loop;
  end loop;
  if has_schema_privilege('service_role', 'catalog_private', 'USAGE') then
    raise exception 'service role can access the private schema';
  end if;
end;
$$;

rollback;
