-- Run against an isolated Supabase database with the migration applied.
begin;

insert into auth.users (id) values
  ('83fae452-cc92-467c-8a56-20481a113c3a'),
  ('a5d29425-40d0-429c-9cad-b3a4219c6256');

set local role anon;
do $$
begin
  if has_table_privilege('public.workout_favorites', 'SELECT,INSERT,UPDATE,DELETE') then
    raise exception 'Guests must not have table access';
  end if;
  if has_any_column_privilege('public.workout_favorites', 'INSERT,UPDATE') then
    raise exception 'Guests must not have column writes';
  end if;
end
$$;
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"83fae452-cc92-467c-8a56-20481a113c3a","role":"authenticated","is_anonymous":false}';
insert into public.saved_workouts (id,name,exercise_ids,exercise_targets,timer_mode,duration_seconds,work_seconds,rest_seconds,rounds,emom_pace)
values ('820987e4-f48c-4a85-bb9b-0f3777140001','Private A','{44,5}','{"8 reps","6 reps"}','intervals',90,30,60,2,'reps');

insert into public.workout_favorites (id,kind,saved_workout_id)
values ('11111111-1111-4111-8111-111111111111','saved','820987e4-f48c-4a85-bb9b-0f3777140001');
insert into public.workout_favorites (id,kind,premade_slug)
values ('22222222-2222-4222-8222-222222222222','premade','the-foundation');

do $$
begin
  if (select count(*) from public.workout_favorites) <> 2 then
    raise exception 'Owner must be able to read their favorites';
  end if;
  begin
    insert into public.workout_favorites (owner_id,id,kind,premade_slug)
    values ('a5d29425-40d0-429c-9cad-b3a4219c6256','33333333-3333-4333-8333-333333333333','premade','the-foundation');
    raise exception 'Supplied owner must be forbidden';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.workout_favorites (id,kind,saved_workout_id)
    values ('44444444-4444-4444-8444-444444444444','saved','820987e4-f48c-4a85-bb9b-0f3777140001');
    raise exception 'A workout can be favorited only once';
  exception when unique_violation then null;
  end;
  begin
    insert into public.workout_favorites (id,kind,saved_workout_id,premade_slug)
    values ('55555555-5555-4555-8555-555555555555','saved','820987e4-f48c-4a85-bb9b-0f3777140001','the-foundation');
    raise exception 'A favorite cannot point at both a save and a pre-made workout';
  exception when check_violation then null;
  end;
  begin
    insert into public.workout_favorites (id,kind,saved_workout_id)
    values ('66666666-6666-4666-8666-666666666666','saved','99999999-9999-4999-8999-999999999999');
    raise exception 'A favorite must point at the owner''s saved workout';
  exception when foreign_key_violation then null;
  end;
  begin
    insert into public.workout_favorites (id,kind,premade_slug)
    values ('77777777-7777-4777-8777-777777777777','premade','Not A Slug');
    raise exception 'A pre-made slug must stay a slug';
  exception when check_violation then null;
  end;
end
$$;

set local request.jwt.claims = '{"sub":"a5d29425-40d0-429c-9cad-b3a4219c6256","role":"authenticated","is_anonymous":false}';
do $$
declare affected integer;
begin
  if exists (select 1 from public.workout_favorites) then
    raise exception 'Another account must not see favorites';
  end if;
  delete from public.workout_favorites where id = '11111111-1111-4111-8111-111111111111';
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'Another account must not delete a favorite'; end if;
end
$$;

set local request.jwt.claims = '{"sub":"83fae452-cc92-467c-8a56-20481a113c3a","role":"authenticated","is_anonymous":true}';
do $$
begin
  if exists (select 1 from public.workout_favorites) then raise exception 'Anonymous auth sessions must not see favorites'; end if;
  begin
    insert into public.workout_favorites (id,kind,premade_slug)
    values ('88888888-8888-4888-8888-888888888888','premade','the-foundation');
    raise exception 'Anonymous auth sessions must not create favorites';
  exception when insufficient_privilege then null;
  end;
end
$$;

set local request.jwt.claims = '{"sub":"83fae452-cc92-467c-8a56-20481a113c3a","role":"authenticated","is_anonymous":false}';
do $$
declare affected integer;
begin
  if (select count(*) from public.workout_favorites) <> 2 then raise exception 'Each user sees exactly their own favorites'; end if;
  delete from public.saved_workouts where id = '820987e4-f48c-4a85-bb9b-0f3777140001';
  get diagnostics affected = row_count;
  if affected <> 1 then raise exception 'The owner can delete their own save'; end if;
  if exists (select 1 from public.workout_favorites where kind = 'saved') then
    raise exception 'Deleting a saved workout must remove its favorite';
  end if;
  if (select count(*) from public.workout_favorites where kind = 'premade') <> 1 then
    raise exception 'A pre-made favorite stays when a saved workout is deleted';
  end if;
end
$$;
rollback;
