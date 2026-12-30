-- Languages: phrases to say aloud (speaking practice), kept on the same review
-- schedule as words and characters. The phrases ship with the app
-- (src/modules/languages/data/phrases-zh.ts).

alter table public.language_progress
  drop constraint language_progress_kind_check,
  add constraint language_progress_kind_check check (kind in ('word', 'character', 'phrase'));
