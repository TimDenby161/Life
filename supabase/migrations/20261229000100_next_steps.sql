-- =============================================================================
-- Next steps: the new Home (29 Dec 2026). Each morning the Claude routine picks
-- one small next step for each goal, a handful a day, instead of adding tasks.
--
--   next_steps   one step for one of you (owner_id) or both of you (owner_id
--                null), for one day. An article on someone's own topic is a step
--                with area 'reading' and a link. Both of you can read them and
--                tick them (set_next_step); only the agents function writes them
--                (agent_save_steps).
--   life_goals.top                  a goal that matters most: its steps come first
--   user_preferences.reading_topic  what someone wants to become an expert in
--   user_preferences.steps_email    get the day's steps by email (off by default)
--
-- A step left alone never piles up: the next morning has its own.
-- =============================================================================

create table public.next_steps (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  -- Null = both of you.
  owner_id uuid,
  day date not null,
  area text not null check (area in ('reading', 'finance', 'wedding', 'meals', 'holidays', 'shopping', 'health', 'table_tennis', 'side_hustles', 'people', 'languages')),
  -- What Home shows above the title: the area, or the reading topic.
  label text not null check (char_length(label) between 1 and 80),
  title text not null check (char_length(title) between 3 and 160),
  minutes integer not null check (minutes between 1 and 60),
  -- An easier version, for a busy day.
  shorter_title text check (char_length(shorter_title) between 3 and 160),
  shorter_minutes integer check (shorter_minutes between 1 and 60),
  shorter boolean not null default false,
  url text check (url ~ '^https://' and char_length(url) <= 500),
  -- A second, shorter article.
  extra_title text check (char_length(extra_title) between 3 and 160),
  extra_url text check (extra_url ~ '^https://' and char_length(extra_url) <= 500),
  extra_minutes integer check (extra_minutes between 1 and 60),
  sort_order integer not null default 0,
  status text not null default 'open' check (status in ('open', 'done', 'skipped')),
  done_by uuid references public.profiles (id) on delete set null,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (household_id, owner_id) references public.household_members (household_id, user_id) on delete cascade,
  check ((status = 'done') = (done_at is not null)),
  check (not shorter or shorter_title is not null)
);

create index next_steps_day_idx on public.next_steps (household_id, day desc, sort_order);

alter table public.next_steps enable row level security;

create policy "next_steps: members read" on public.next_steps
  for select to authenticated using (public.is_household_member(household_id));

grant select on public.next_steps to authenticated;

alter publication supabase_realtime add table public.next_steps;

-- Tick, untick, "not today" or the shorter version: the only changes the app makes.
create or replace function public.set_next_step(p_id uuid, p_status text default null, p_shorter boolean default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_status is not null and p_status not in ('open', 'done', 'skipped') then
    raise exception 'Unknown status' using errcode = '22023';
  end if;
  update public.next_steps s
  set status = coalesce(p_status, s.status),
      done_by = case when p_status is null then s.done_by when p_status = 'done' then coalesce(s.done_by, (select auth.uid())) end,
      done_at = case when p_status is null then s.done_at when p_status = 'done' then coalesce(s.done_at, now()) end,
      shorter = case when s.shorter_title is null then false else coalesce(p_shorter, s.shorter) end
  where s.id = p_id and public.is_household_member(s.household_id);
  if not found then
    raise exception 'No such step' using errcode = '42501';
  end if;
end;
$$;

revoke execute on function public.set_next_step(uuid, text, boolean) from public, anon;
grant execute on function public.set_next_step(uuid, text, boolean) to authenticated;

-- The day's steps, already checked by the agents function. Saving again replaces
-- them, except for anyone (or both of you) who has already ticked or skipped one
-- that day. Returns how many were saved.
create or replace function public.agent_save_steps(p_household_id uuid, p_day date, p_items jsonb)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_added integer;
begin
  perform 1 from public.households where id = p_household_id for update;

  delete from public.next_steps s
  where s.household_id = p_household_id and s.day = p_day
    and not exists (
      select 1 from public.next_steps d
      where d.household_id = p_household_id and d.day = p_day and d.status <> 'open' and d.owner_id is not distinct from s.owner_id
    );

  insert into public.next_steps (household_id, owner_id, day, area, label, title, minutes, shorter_title, shorter_minutes, url, extra_title, extra_url, extra_minutes, sort_order)
  select p_household_id, i.owner_id, p_day, i.area, i.label, i.title, i.minutes, i.shorter_title, i.shorter_minutes, i.url, i.extra_title, i.extra_url, i.extra_minutes, coalesce(i.sort_order, 0)
  from jsonb_to_recordset(coalesce(p_items, '[]'::jsonb)) as i(
    owner_id uuid, area text, label text, title text, minutes integer, shorter_title text, shorter_minutes integer,
    url text, extra_title text, extra_url text, extra_minutes integer, sort_order integer)
  where not exists (
    select 1 from public.next_steps d
    where d.household_id = p_household_id and d.day = p_day and d.owner_id is not distinct from i.owner_id
  )
  order by i.sort_order
  limit 20;
  get diagnostics v_added = row_count;
  return v_added;
end;
$$;

revoke execute on function public.agent_save_steps(uuid, date, jsonb) from public, anon, authenticated;
grant execute on function public.agent_save_steps(uuid, date, jsonb) to service_role;

alter table public.life_goals add column top boolean not null default false;
grant insert (top) on public.life_goals to authenticated;
grant update (top) on public.life_goals to authenticated;

alter table public.user_preferences
  add column reading_topic text check (char_length(trim(reading_topic)) between 1 and 80),
  add column steps_email boolean not null default false,
  add column steps_emailed_on date;

create or replace function public.agent_steps_emailed(p_household_id uuid, p_user_id uuid, p_day date)
returns void
language sql
set search_path = ''
as $$
  update public.user_preferences p set steps_emailed_on = p_day
  where p.user_id = p_user_id
    and exists (select 1 from public.household_members m where m.household_id = p_household_id and m.user_id = p_user_id);
$$;

revoke execute on function public.agent_steps_emailed(uuid, uuid, date) from public, anon, authenticated;
grant execute on function public.agent_steps_emailed(uuid, uuid, date) to service_role;
