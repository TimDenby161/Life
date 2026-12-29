-- Goals with targets: what a target needs, and that the partner can update it.
-- Run with: npm run test:db   (requires the local stack: supabase start)
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

create function pg_temp.as_user(p_id uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
end $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

select set_config('t.rob', '11111111-1111-1111-1111-111111111111', true);
select set_config('t.nina', '22222222-2222-2222-2222-222222222222', true);
select set_config('t.out', '33333333-3333-3333-3333-333333333333', true);
select set_config('t.hh', (select household_id::text from household_members where user_id = current_setting('t.rob')::uuid), true);
delete from life_goals;

select pg_temp.as_user(current_setting('t.rob')::uuid);
select lives_ok(format($$insert into life_goals (household_id, owner_id, area, goal, measure, start_value, target_value, start_on, due_on)
  values (%L, %L, 'reading', 'Read about birds', 'articles', 0, 100, '2027-01-01', '2027-12-31')$$, current_setting('t.hh'), current_setting('t.rob')), 'a counted target');
select lives_ok(format($$insert into life_goals (household_id, area, goal, measure, due_on) values (%L, 'wedding', 'Choose the band', 'done', '2027-06-30')$$,
  current_setting('t.hh')), 'something to do by a date');
select throws_ok(format($$insert into life_goals (household_id, area, goal, measure, target_value) values (%L, 'side_hustles', 'Sell kites', 'number', 10)$$,
  current_setting('t.hh')), '23514', null, 'a number needs dates');
select throws_ok(format($$insert into life_goals (household_id, area, goal, measure, target_value) values (%L, 'health', 'Sleep', 'sleep', 8)$$,
  current_setting('t.hh')), '23514', null, 'sleep belongs to one person');
select throws_ok(format($$insert into life_goals (household_id, area, goal, measure, due_on) values (%L, 'wedding', 'Band', 'vibes', '2027-06-30')$$,
  current_setting('t.hh')), '23514', null, 'only known measures');

select pg_temp.as_user(current_setting('t.nina')::uuid);
update life_goals set current_value = 1 where measure = 'done';
select is((select current_value from life_goals where measure = 'done'), 1::numeric, 'the partner ticks a shared one');
select throws_ok($$update life_goals set start_on = '2028-01-01' where measure = 'articles'$$, '23514', null, 'the end is after the start');

select pg_temp.as_user(current_setting('t.out')::uuid);
select is((select count(*)::int from life_goals), 0, 'an outsider sees none');

select * from finish();
rollback;
