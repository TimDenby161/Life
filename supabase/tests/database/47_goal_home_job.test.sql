-- A goal kept by a repeating job: shared, the household's own job, up to seven days a week.
-- Run with: npm run test:db   (requires the local stack: supabase start)
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

create function pg_temp.as_user(p_id uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
end $$;
grant execute on all functions in schema pg_temp to authenticated;

select set_config('t.rob', '11111111-1111-1111-1111-111111111111', true);
select set_config('t.hh', (select household_id::text from household_members where user_id = current_setting('t.rob')::uuid), true);
select set_config('t.joint', (select id::text from task_lists where household_id = current_setting('t.hh')::uuid and kind = 'joint'), true);
delete from life_goals;

select pg_temp.as_user(current_setting('t.rob')::uuid);
with t as (
  insert into tasks (household_id, list_id, title, recurrence, due_date)
  values (current_setting('t.hh')::uuid, current_setting('t.joint')::uuid, 'Feed the birds', '{"freq":"daily","afterDone":true}', current_date)
  returning id
)
select set_config('t.task', id::text, true) from t;

select lives_ok(format($$insert into life_goals (household_id, area, goal, measure, target_value, start_on, task_id) values (%L, 'home', 'Birds fed', 'job', 5, '2027-01-01', %L)$$,
  current_setting('t.hh'), current_setting('t.task')), 'a shared goal kept by a job');
select throws_ok(format($$insert into life_goals (household_id, area, goal, measure, target_value, start_on, task_id) values (%L, 'home', 'Birds fed', 'job', 8, '2027-01-01', %L)$$,
  current_setting('t.hh'), current_setting('t.task')), '23514', null, 'a week has seven days');
select throws_ok(format($$insert into life_goals (household_id, area, goal, measure, start_on, task_id) values (%L, 'home', 'Birds fed', 'job', '2027-01-01', %L)$$,
  current_setting('t.hh'), current_setting('t.task')), '23514', null, 'it needs a number of days');
select throws_ok(format($$insert into life_goals (household_id, area, goal, measure, target_value, start_on, task_id) values (%L, 'home', 'Birds fed', 'job', 5, '2027-01-01', %L)$$,
  current_setting('t.hh'), gen_random_uuid()), '23503', null, 'the job must be the household''s own');
select throws_ok(format($$insert into life_goals (household_id, area, goal, measure, target_value) values (%L, 'home', 'Kites', 'number', 5)$$,
  current_setting('t.hh')), '23514', null, 'a number still needs dates');

delete from tasks where id = current_setting('t.task')::uuid;
select is((select count(*)::int from life_goals where measure = 'job' and task_id is null), 1, 'removing the job keeps the goal');

select * from finish();
rollback;
