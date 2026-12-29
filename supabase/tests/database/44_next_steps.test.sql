-- Next steps: read and ticked by the household, written only by the service role.
-- Run with: npm run test:db   (requires the local stack: supabase start)
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

create function pg_temp.as_user(p_id uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
end $$;
create function pg_temp.as_service() returns void language plpgsql as $$
begin
  perform set_config('role', 'service_role', true);
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
end $$;
grant execute on all functions in schema pg_temp to authenticated, service_role, anon;

select set_config('t.rob', '11111111-1111-1111-1111-111111111111', true);
select set_config('t.nina', '22222222-2222-2222-2222-222222222222', true);
select set_config('t.out', '33333333-3333-3333-3333-333333333333', true);
select set_config('t.hh', (select household_id::text from household_members where user_id = current_setting('t.rob')::uuid), true);
delete from next_steps;

-- Checked as privileges, not calls (see 16_agents: refused calls crash CI's Postgres image).
select ok(not has_table_privilege('authenticated', 'public.next_steps', 'insert, update, delete'), 'members cannot write steps directly');
select ok(not has_function_privilege('authenticated', 'public.agent_save_steps(uuid, date, jsonb)', 'execute')
  and not has_function_privilege('authenticated', 'public.agent_steps_emailed(uuid, uuid, date)', 'execute'), 'members cannot call the service functions');

select pg_temp.as_service();
select is(agent_save_steps(current_setting('t.hh')::uuid, '2026-12-29', json_build_array(
  json_build_object('owner_id', current_setting('t.rob'), 'area', 'reading', 'label', 'Birds', 'title', 'Read: About owls', 'minutes', 10, 'url', 'https://example.com/owls', 'sort_order', 0),
  json_build_object('owner_id', current_setting('t.nina'), 'area', 'health', 'label', 'Health', 'title', 'Go for a walk', 'minutes', 20, 'sort_order', 1),
  json_build_object('owner_id', null, 'area', 'wedding', 'label', 'Wedding', 'title', 'Pick three songs', 'minutes', 15, 'shorter_title', 'Pick one song', 'shorter_minutes', 5, 'sort_order', 2)
)::jsonb), 3, 'saves the day''s steps');

select pg_temp.as_user(current_setting('t.rob')::uuid);
select is((select count(*)::int from next_steps), 3, 'members read everyone''s steps');
select set_next_step((select id from next_steps where area = 'wedding'), 'done');
select is((select status || ' ' || (done_by = current_setting('t.rob')::uuid)::text || ' ' || (done_at is not null)::text from next_steps where area = 'wedding'),
  'done true true', 'a tick says who and when');

select pg_temp.as_user(current_setting('t.nina')::uuid);
select set_next_step((select id from next_steps where area = 'wedding'), 'done');
select is((select done_by from next_steps where area = 'wedding'), current_setting('t.rob')::uuid, 'ticking it again keeps who did it first');
select set_next_step((select id from next_steps where area = 'wedding'), 'open');
select ok((select status = 'open' and done_by is null and done_at is null from next_steps where area = 'wedding'), 'unticking clears it');
select set_next_step((select id from next_steps where area = 'wedding'), null, true);
select ok((select shorter and status = 'open' from next_steps where area = 'wedding'), 'the shorter version can be chosen');
select set_next_step((select id from next_steps where area = 'health'), null, true);
select ok((select not shorter from next_steps where area = 'health'), 'a step with no shorter version stays as it is');
select set_next_step((select id from next_steps where area = 'health'), 'skipped');

select pg_temp.as_service();
select is(agent_save_steps(current_setting('t.hh')::uuid, '2026-12-29', json_build_array(
  json_build_object('owner_id', current_setting('t.rob'), 'area', 'finance', 'label', 'Finance', 'title', 'Check the pot', 'minutes', 5, 'sort_order', 0),
  json_build_object('owner_id', current_setting('t.nina'), 'area', 'people', 'label', 'People', 'title', 'Ring a friend', 'minutes', 10, 'sort_order', 1)
)::jsonb), 1, 'saving again skips anyone who has already ticked or skipped one');
select is((select string_agg(title, ', ' order by title) from next_steps), 'Check the pot, Go for a walk', 'and replaces the rest');
select throws_ok(
  $$ select agent_save_steps(current_setting('t.hh')::uuid, '2026-12-30', '[{"area":"reading","label":"Birds","title":"Read this","minutes":5,"url":"http://example.com"}]') $$,
  '23514', null, 'only https links');
select agent_steps_emailed(current_setting('t.hh')::uuid, current_setting('t.rob')::uuid, '2026-12-29');
select agent_steps_emailed(current_setting('t.hh')::uuid, current_setting('t.out')::uuid, '2026-12-29');
select is((select count(*)::int from user_preferences where steps_emailed_on = '2026-12-29'), 1, 'marks the email sent, only for a member');

select pg_temp.as_user(current_setting('t.rob')::uuid);
update user_preferences set reading_topic = 'Birds' where user_id = current_setting('t.rob')::uuid;
select is((select reading_topic from user_preferences), 'Birds', 'you set your own topic');
select throws_ok($$ update user_preferences set reading_topic = ' ' $$, '23514', null, 'a topic cannot be blank');

select pg_temp.as_user(current_setting('t.out')::uuid);
select is((select count(*)::int from next_steps), 0, 'outsiders see no steps');
select set_config('t.step', '', true);
select pg_temp.as_service();
select set_config('t.step', (select id::text from next_steps limit 1), true);
select pg_temp.as_user(current_setting('t.out')::uuid);
select throws_ok($$ select set_next_step(current_setting('t.step')::uuid, 'done') $$, '42501', null, 'outsiders cannot tick them');

select * from finish();
rollback;
