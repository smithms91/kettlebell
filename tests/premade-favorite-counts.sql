-- Run against an isolated Supabase database with the migration applied.
begin;

insert into auth.users (id) values
  ('83fae452-cc92-467c-8a56-20481a113c3a'),
  ('a5d29425-40d0-429c-9cad-b3a4219c6256');

set local role authenticated;
set local request.jwt.claims = '{"sub":"83fae452-cc92-467c-8a56-20481a113c3a","role":"authenticated","is_anonymous":false}';
insert into public.saved_workouts (id,name,exercise_ids,exercise_targets,timer_mode,duration_seconds,work_seconds,rest_seconds,rounds,emom_pace)
values ('820987e4-f48c-4a85-bb9b-0f3777140001','Private A','{44}','{"8 reps"}','intervals',90,30,60,2,'reps');
insert into public.workout_favorites (id,kind,saved_workout_id)
values ('11111111-1111-4111-8111-111111111111','saved','820987e4-f48c-4a85-bb9b-0f3777140001');
insert into public.workout_favorites (id,kind,premade_slug)
values ('22222222-2222-4222-8222-222222222222','premade','the-foundation');
insert into public.workout_favorites (id,kind,premade_slug)
values ('33333333-3333-4333-8333-333333333333','premade','fairway-strength');

set local request.jwt.claims = '{"sub":"a5d29425-40d0-429c-9cad-b3a4219c6256","role":"authenticated","is_anonymous":false}';
insert into public.workout_favorites (id,kind,premade_slug)
values ('44444444-4444-4444-8444-444444444444','premade','the-foundation');

set local role anon;
do $$
declare counts jsonb;
begin
  if has_table_privilege('public.workout_favorites', 'SELECT,INSERT,UPDATE,DELETE') then
    raise exception 'Guests must not read or write favorite rows';
  end if;
  counts := public.premade_favorite_counts();
  if not (counts @> '[{"slug":"the-foundation","count":2},{"slug":"fairway-strength","count":1}]'::jsonb)
     or (select count(*) from jsonb_array_elements(counts)) <> 2 then
    raise exception 'Pre-made counts must be one number per slug';
  end if;
  if exists (
    select 1 from jsonb_array_elements(counts) item
    where item ? 'owner_id' or item ? 'saved_workout_id' or item ? 'id'
  ) then
    raise exception 'A count must not include who favorited the workout';
  end if;
end
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"a5d29425-40d0-429c-9cad-b3a4219c6256","role":"authenticated","is_anonymous":false}';
do $$
declare counts jsonb;
begin
  if (select count(*) from public.workout_favorites) <> 1 then
    raise exception 'A signed-in person still sees only their own favorite rows';
  end if;
  counts := public.premade_favorite_counts();
  if (select count(*) from jsonb_array_elements(counts) item where item->>'slug' = 'the-foundation' and item->>'count' = '2') <> 1 then
    raise exception 'The public count includes every person, not only the caller';
  end if;
end
$$;

rollback;
