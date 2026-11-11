-- =============================================================================
-- Holidays (/holidays): every upcoming trip with what it costs, what's paid,
-- and a link to its plan (the trip page on claude.ai).
--
-- trips gains:
--   cost_minor   rough cost for both of you, from the plan (pence).
--   paid_minor   what's been paid so far.
--   plan_url     the trip page; only https links.
--   confirmed    going (true) or still an idea (false). Ideas show on
--                Holidays but the Travel agent leaves them alone, so two
--                alternatives for the same weeks don't both nag for bookings.
-- =============================================================================

alter table public.trips
  add column cost_minor bigint check (cost_minor is null or cost_minor between 0 and 100000000),
  add column paid_minor bigint not null default 0 check (paid_minor between 0 and 100000000),
  add column plan_url text check (plan_url is null or (char_length(plan_url) <= 300 and plan_url ~ '^https://')),
  add column confirmed boolean not null default true;

grant insert (cost_minor, paid_minor, plan_url, confirmed), update (cost_minor, paid_minor, plan_url, confirmed) on public.trips to authenticated;

