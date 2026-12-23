-- Signing up: a new account opens one household of its own, with its areas in
-- order, sees nobody else's, and can't reach the shared Google account or Claude.
-- Run with: npm run test:db   (requires the local stack: supabase start)
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, email, raw_user_meta_data)
values ('77777777-7777-7777-7777-777777777777', 'newbie@life.local', '{"display_name": "Kit"}');
select set_config('t.hh', (select household_id::text from household_members where user_id = '11111111-1111-1111-1111-111111111111'), true);

select ok((select trusted from households where id = current_setting('t.hh')::uuid), 'a household an admin made is trusted');
select ok(not has_function_privilege('anon', 'public.create_my_household(text[])', 'execute'), 'signed out can''t open a household');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "77777777-7777-7777-7777-777777777777", "role": "authenticated"}', true);

select is((select count(*)::int from households), 0, 'a new account starts with no household');
select throws_ok($$ select create_my_household(array['tasks', 'nonsense']) $$, '23514', null, 'an unknown area is refused');
select lives_ok($$ select create_my_household(array['health', 'meals', 'tasks']) $$, 'opens a household');
select is((select name from households), 'Kit', 'named after them, and the only one they can see');
select is((select trusted from households), false, 'it isn''t trusted');
select is((select areas from user_preferences), array['health', 'meals', 'tasks'], 'their areas are saved in order');
select is((select idea_areas from user_preferences), '{}'::text[], 'no daily ideas from Claude');
select is((select count(*)::int from household_members), 1, 'they are its only member');
select throws_ok($$ select create_my_household(array['tasks']) $$, 'P0001', 'You already have a household.', 'only one each');
select throws_ok($$ update households set trusted = true $$, '42501', null, 'they can''t make it trusted');

select throws_ok(
  $$ insert into calendar_integrations (household_id, provider, mode, name, google_calendar_id)
     select id, 'google', 'service_account', 'Theirs', 'someone@example.com' from households $$,
  'P0001', null, 'can''t read a calendar through the shared Google account');
select throws_ok(
  $$ insert into finance_sheet_sources (household_id, name, spreadsheet_id, sheet_name)
     select id, 'Sheet', repeat('a', 44), 'Tab' from households $$,
  'P0001', null, 'nor a finance sheet');
select throws_ok(
  $$ insert into hustle_settings (household_id, spreadsheet_id, sheet_name) select id, repeat('a', 44), 'Tab' from households $$,
  'P0001', null, 'nor a side-hustle sheet');
select throws_ok($$ update user_preferences set ai_priorities = true $$, 'P0001', null, 'nor switch on Claude''s picks');
select lives_ok($$ update user_preferences set areas = array['tasks', 'health'] $$, 'they can change their order');

select * from finish();
rollback;
