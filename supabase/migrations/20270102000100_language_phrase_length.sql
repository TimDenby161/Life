-- Languages: room for Spanish phrases (src/modules/languages/data/phrases-es.ts),
-- which are longer than the 20 characters a word needed.

alter table public.language_progress
  drop constraint language_progress_item_check,
  add constraint language_progress_item_check check (char_length(item) between 1 and 80);
