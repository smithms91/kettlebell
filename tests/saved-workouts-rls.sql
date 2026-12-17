-- Run against an isolated Supabase database with the migration applied.
begin;

insert into auth.users (id) values
  ('83fae452-cc92-467c-8a56-20481a113c3a'),
  ('a5d29425-40d0-429c-9cad-b3a4219c6256');

set local role anon;
do $$
begin
  if has_table_privilege('public.saved_workouts', 'SELECT,INSERT,UPDATE,DELETE') then
    raise exception 'Guests must not have table access';
  end if;
  if has_any_column_privilege('public.saved_workouts', 'INSERT,UPDATE') then
    raise exception 'Guests must not have column writes';
  end if;
end
$$;
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"83fae452-cc92-467c-8a56-20481a113c3a","role":"authenticated","is_anonymous":false}';
insert into public.saved_workouts (id,name,exercise_ids,exercise_targets,timer_mode,duration_seconds,work_seconds,rest_seconds,rounds,emom_pace)
values ('820987e4-f48c-4a85-bb9b-0f3777140001','Private A','{44,5}','{"",""}','intervals',90,30,60,2,'reps');
do $$
begin
  if not exists (select 1 from public.saved_workouts where owner_id = auth.uid() and exercise_ids = '{44,5}') then
    raise exception 'Owner must be able to read a save with its original order';
  end if;
  begin
    insert into public.saved_workouts (owner_id,id,name,exercise_ids,exercise_targets,timer_mode,duration_seconds,work_seconds,rest_seconds,rounds,emom_pace)
    values ('a5d29425-40d0-429c-9cad-b3a4219c6256','820987e4-f48c-4a85-bb9b-0f3777140002','Spoof','{}','{}','countdown',90,30,60,2,'reps');
    raise exception 'Supplied owner must be forbidden';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.saved_workouts (id,name,exercise_ids,exercise_targets,timer_mode,duration_seconds,work_seconds,rest_seconds,rounds,emom_pace)
    values ('820987e4-f48c-4a85-bb9b-0f3777140001','Retry','{}','{}','countdown',90,30,60,2,'reps');
    raise exception 'A repeated save ID must not create another row';
  exception when unique_violation then null;
  end;
  begin
    insert into public.saved_workouts (id,name,exercise_ids,exercise_targets,timer_mode,duration_seconds,work_seconds,rest_seconds,rounds,emom_pace)
    values ('820987e4-f48c-4a85-bb9b-0f3777140003','Invalid','{}','{}','emom',90,30,60,2,'reps');
    raise exception 'Invalid EMOM must be rejected at the DB';
  exception when check_violation then null;
  end;
  update public.saved_workouts
  set name = 'Private A revised',
      exercise_targets = '{"10","12"}',
      timer_mode = 'countdown',
      duration_seconds = 75
  where id = '820987e4-f48c-4a85-bb9b-0f3777140001';
  if not exists (
    select 1 from public.saved_workouts
    where id = '820987e4-f48c-4a85-bb9b-0f3777140001'
      and name = 'Private A revised'
      and exercise_targets = '{"10","12"}'
      and timer_mode = 'countdown'
      and duration_seconds = 75
  ) then
    raise exception 'Owner must be able to revise a saved workout in place';
  end if;
  if (select count(*) from public.saved_workouts where id = '820987e4-f48c-4a85-bb9b-0f3777140001') <> 1 then
    raise exception 'Revising a workout must not create another row';
  end if;
end
$$;

set local request.jwt.claims = '{"sub":"a5d29425-40d0-429c-9cad-b3a4219c6256","role":"authenticated","is_anonymous":false}';
do $$
declare affected integer;
begin
  if exists (select 1 from public.saved_workouts) then
    raise exception 'Another account must not see the save';
  end if;
  delete from public.saved_workouts where id = '820987e4-f48c-4a85-bb9b-0f3777140001';
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'Another account must not delete the save'; end if;
  update public.saved_workouts set name = 'Hijack' where id = '820987e4-f48c-4a85-bb9b-0f3777140001';
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'Another account must not revise the save'; end if;
end
$$;
insert into public.saved_workouts (id,name,exercise_ids,exercise_targets,timer_mode,duration_seconds,work_seconds,rest_seconds,rounds,emom_pace)
values ('820987e4-f48c-4a85-bb9b-0f3777140001','Private B','{}','{}','countdown',90,30,60,2,'reps');

set local request.jwt.claims = '{"sub":"83fae452-cc92-467c-8a56-20481a113c3a","role":"authenticated","is_anonymous":true}';
do $$
begin
  if exists (select 1 from public.saved_workouts) then raise exception 'Anonymous auth sessions must not see saves'; end if;
  begin
    insert into public.saved_workouts (id,name,exercise_ids,exercise_targets,timer_mode,duration_seconds,work_seconds,rest_seconds,rounds,emom_pace)
    values ('820987e4-f48c-4a85-bb9b-0f3777140004','Anonymous','{}','{}','countdown',90,30,60,2,'reps');
    raise exception 'Anonymous auth sessions must not create saves';
  exception when insufficient_privilege then null;
  end;
end
$$;

set local request.jwt.claims = '{"sub":"83fae452-cc92-467c-8a56-20481a113c3a","role":"authenticated","is_anonymous":false}';
do $$
declare affected integer;
begin
  if (select count(*) from public.saved_workouts) <> 1 then raise exception 'Each user sees exactly their own copy'; end if;
  delete from public.saved_workouts where id = '820987e4-f48c-4a85-bb9b-0f3777140001';
  get diagnostics affected = row_count;
  if affected <> 1 then raise exception 'The owner can delete their own save'; end if;
end
$$;
rollback;
