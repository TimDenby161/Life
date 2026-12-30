-- The bucket list is shared within the household; outsiders see and add nothing.
-- Run with: npm run test:db   (requires the local stack: supabase start)
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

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
delete from places;

select pg_temp.as_user(current_setting('t.rob')::uuid);
select lives_ok(format($$insert into places (household_id, name, area, year) values (%L, 'The Moon', 'europe', 2030)$$, current_setting('t.hh')), 'a member adds a place');
select throws_ok(format($$insert into places (household_id, name, area) values (%L, 'the moon', 'europe')$$, current_setting('t.hh')), '23505', null, 'only once in an area');
select throws_ok(format($$insert into places (household_id, name, area) values (%L, 'Mars', 'space')$$, current_setting('t.hh')), '23514', null, 'only known areas');

select pg_temp.as_user(current_setting('t.nina')::uuid);
update places set done = true;
select is((select done from places), true, 'the partner ticks it');

select pg_temp.as_user(current_setting('t.out')::uuid);
select is((select count(*)::int from places), 0, 'an outsider sees none');
select throws_ok(format($$insert into places (household_id, name, area) values (%L, 'Sneaky', 'europe')$$, current_setting('t.hh')), '42501', null, 'or adds any');

select * from finish();
rollback;
