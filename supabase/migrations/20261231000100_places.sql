-- =============================================================================
-- Bucket list (Holidays): places to see in a lifetime, from abroad to a day out
-- at home. Shared by both of you, like trips.
--
--   area   where it is, for the list's filter
--   year   the year you want to do it in; null = some day
--   done   you've been
-- =============================================================================

create table public.places (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  area text not null check (area in ('london', 'uk', 'grounds', 'europe', 'africa', 'asia', 'north_america', 'south_america', 'oceania', 'antarctica')),
  year smallint check (year between 2020 and 2100),
  done boolean not null default false,
  sort_order integer not null default 0,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index places_name_idx on public.places (household_id, area, lower(name));

create trigger places_updated_at before update on public.places
  for each row execute function public.set_updated_at();

alter table public.places enable row level security;

create policy "places: members all" on public.places
  for all to authenticated
  using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));

grant select, delete on public.places to authenticated;
grant insert (household_id, name, area, year, done, sort_order) on public.places to authenticated;
grant update (name, area, year, done, sort_order) on public.places to authenticated;

alter publication supabase_realtime add table public.places;
