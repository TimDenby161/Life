-- =============================================================================
-- Goals with targets (30 Dec 2026): a goal can say how it is measured, how far
-- it has to go and by when, so the Goals page can show what is on track.
--
--   measure       null = no target. 'done' = one thing to do by due_on.
--                 'number' = current_value is typed in. The rest are counted
--                 from what Life already holds: articles ticked, words learned,
--                 the latest weight, nights at or over the hours, or what is
--                 in the pot for savings_goal_id (which has its own amount
--                 and date).
--   start_value / start_on    where it was, and when, for working out the pace
-- =============================================================================

alter table public.life_goals drop constraint life_goals_area_check;
alter table public.life_goals add constraint life_goals_area_check
  check (area in ('reading', 'finance', 'wedding', 'meals', 'holidays', 'shopping', 'health', 'table_tennis', 'side_hustles', 'people', 'languages'));

alter table public.life_goals
  add column measure text check (measure in ('done', 'number', 'articles', 'words_zh', 'words_es', 'weight', 'sleep', 'savings')),
  add column start_value numeric,
  add column target_value numeric check (target_value > 0),
  add column current_value numeric,
  add column unit text check (char_length(trim(unit)) between 1 and 30),
  add column start_on date,
  add column due_on date,
  add column savings_goal_id uuid references public.savings_goals (id) on delete set null,
  add constraint life_goals_dates_check check (due_on > start_on),
  add constraint life_goals_target_check check (
    measure is null or measure = 'savings'
    or (measure = 'done' and due_on is not null)
    or (measure = 'sleep' and target_value is not null)
    or (target_value is not null and start_on is not null and due_on is not null)
  ),
  -- What is counted for one person can't be a goal for both.
  add constraint life_goals_measure_owner_check check (owner_id is not null or measure is null or measure in ('done', 'number', 'savings'));

grant insert (measure, start_value, target_value, current_value, unit, start_on, due_on, savings_goal_id) on public.life_goals to authenticated;
grant update (measure, start_value, target_value, current_value, unit, start_on, due_on, savings_goal_id) on public.life_goals to authenticated;
