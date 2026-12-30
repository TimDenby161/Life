-- =============================================================================
-- A tidy home as a goal, and goals kept by a repeating job.
--
--   area 'home'     The house. Its jobs are already on Home, so the morning
--                   steps don't plan any for it.
--   measure 'job'   task_id is a repeating job; target_value is the days a week
--                   it should be ticked. Shared or one person's. Counted from
--                   the ticks, whoever made them. Home shows that job first.
-- =============================================================================

alter table public.life_goals
  drop constraint life_goals_area_check,
  add constraint life_goals_area_check
    check (area in ('reading', 'finance', 'wedding', 'meals', 'holidays', 'shopping', 'health', 'table_tennis', 'side_hustles', 'people', 'languages', 'home')),
  drop constraint life_goals_measure_check,
  add constraint life_goals_measure_check
    check (measure in ('done', 'number', 'articles', 'words_zh', 'words_es', 'weight', 'sleep', 'savings', 'job')),
  drop constraint life_goals_target_check,
  add constraint life_goals_target_check check (
    measure is null or measure = 'savings'
    or (measure = 'done' and due_on is not null)
    or (measure = 'sleep' and target_value is not null)
    or (measure = 'job' and target_value is not null and target_value <= 7 and start_on is not null)
    or (measure <> 'job' and target_value is not null and start_on is not null and due_on is not null)
  ),
  drop constraint life_goals_measure_owner_check,
  add constraint life_goals_measure_owner_check
    check (owner_id is not null or measure is null or measure in ('done', 'number', 'savings', 'job')),
  add column task_id uuid,
  add constraint life_goals_task_fkey foreign key (task_id, household_id)
    references public.tasks (id, household_id) on delete set null (task_id);

create index life_goals_task_idx on public.life_goals (task_id) where task_id is not null;

grant insert (task_id), update (task_id) on public.life_goals to authenticated;
