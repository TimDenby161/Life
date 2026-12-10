-- =============================================================================
-- Wedding venues: a guessed cost next to the real one, and how far along you are
-- with each (Rob, 28 Nov 2026).
--
--   estimate_minor  a rough all-in cost (integer pence) until a real quote is in;
--                   the app shows it as "~£17k" and price_minor (the real price)
--                   takes over once typed. Both are typed by either of you.
--   stage           todo → emailed → replied → quoted → visit_booked → visited
--                   → shortlisted → booked, or ruled_out. Replaces the Visited
--                   tick in the app; `visited` stays in the table, untouched.
--
-- Guesses that were written into price_minor and the note ("Midweek guess:
-- ~£12k all-in (...), not a quote. ...") move into estimate_minor, and the note
-- keeps only the facts. Safe to run twice.
-- =============================================================================

alter table public.wedding_venues
  add column if not exists estimate_minor bigint check (estimate_minor is null or (estimate_minor >= 0 and estimate_minor <= 100000000000)),
  add column if not exists stage text not null default 'todo'
    check (stage in ('todo', 'emailed', 'replied', 'quoted', 'visit_booked', 'visited', 'shortlisted', 'booked', 'ruled_out'));

grant insert (estimate_minor, stage), update (estimate_minor, stage) on public.wedding_venues to authenticated;

-- Move written-in guesses out of the price and the note.
with guessed as (
  select id,
         (substring(note from '^(?:Midweek guess|Guess): ~?£([0-9]+(?:\.[0-9]+)?)k')::numeric * 100000)::bigint as est
  from public.wedding_venues
  where note ~ '^(Midweek guess|Guess): ~?£[0-9]+(\.[0-9]+)?k' and estimate_minor is null
)
update public.wedding_venues v
set estimate_minor = g.est,
    price_minor = case when v.price_minor = g.est then null else v.price_minor end,
    note = nullif(trim(regexp_replace(v.note, '^(Midweek guess|Guess):.*?not a quote\.\s*', '')), '')
from guessed g
where v.id = g.id;
