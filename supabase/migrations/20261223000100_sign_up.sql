-- =============================================================================
-- Signing up: someone with a new account opens their own household and says
-- which areas matter to them, most important first.
--
--   user_preferences.areas  the areas a person picked, in their order. The menu
--                           follows it. Null = never asked: the usual order.
--   households.trusted      false for a household someone opened themselves.
--                           Only trusted ones may use what is shared with, or
--                           paid for by, the people who run Life: the Google
--                           service account (it can read any calendar or sheet
--                           shared with it, so an address typed by a stranger
--                           would show them someone else's), Claude's paid calls
--                           and the morning routine. Not client-writable.
--
-- Whether new accounts can be made at all is Supabase Auth's own switch
-- ("Allow new users to sign up"), which stays off until it is opened.
-- =============================================================================

alter table public.user_preferences
  add column areas text[]
    check (areas <@ array['tasks', 'calendar', 'meals', 'shopping', 'finances', 'health', 'jobs', 'holidays', 'goals',
                          'people', 'investments', 'languages', 'hustles', 'wedding', 'table-tennis']
           and cardinality(areas) <= 15);
-- user_preferences already has owner-only select/insert/update, which covers it.

-- True by default: bootstrap_household is run by an admin. households has column
-- grants for update, so clients can read this but not change it.
alter table public.households add column trusted boolean not null default true;

create or replace function public.create_my_household(p_areas text[])
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_email text;
  v_name text;
  v_household uuid;
begin
  if v_user is null then
    raise exception 'Sign in first.' using errcode = '42501';
  end if;
  if exists (select 1 from public.household_members where user_id = v_user) then
    raise exception 'You already have a household.';
  end if;
  select u.email into v_email from auth.users u where u.id = v_user;
  select p.display_name into v_name from public.profiles p where p.id = v_user;

  -- One household per user is a unique index, so two taps at once can't make two.
  v_household := public.bootstrap_household(v_name, jsonb_build_array(jsonb_build_object('email', v_email)));
  update public.households set trusted = false where id = v_household;
  update public.user_preferences
    set areas = p_areas, idea_areas = '{}', ai_summaries = false, ai_priorities = false
    where user_id = v_user;
  return v_household;
end;
$$;

revoke all on function public.create_my_household(text[]) from public, anon;
grant execute on function public.create_my_household(text[]) to authenticated;

-- The shared Google account: a trusted household only.
create or replace function public.require_trusted_household()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.households h where h.id = new.household_id and h.trusted) then
    raise exception 'Connecting Google isn’t available on new accounts yet.';
  end if;
  return new;
end;
$$;
revoke all on function public.require_trusted_household() from public, anon, authenticated;

create trigger calendar_integrations_trusted before insert or update on public.calendar_integrations
  for each row when (new.mode = 'service_account') execute function public.require_trusted_household();
create trigger finance_sheet_sources_trusted before insert or update on public.finance_sheet_sources
  for each row execute function public.require_trusted_household();
create trigger hustle_settings_trusted before insert or update on public.hustle_settings
  for each row execute function public.require_trusted_household();

-- Claude's switches: the same.
create or replace function public.require_trusted_for_ai()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.household_members m join public.households h on h.id = m.household_id
    where m.user_id = new.user_id and not h.trusted
  ) then
    raise exception 'Claude’s help isn’t available on new accounts yet.';
  end if;
  return new;
end;
$$;
revoke all on function public.require_trusted_for_ai() from public, anon, authenticated;

create trigger user_preferences_trusted before insert or update of ai_summaries, ai_priorities, idea_areas on public.user_preferences
  for each row when (new.ai_summaries or new.ai_priorities or cardinality(new.idea_areas) > 0)
  execute function public.require_trusted_for_ai();
