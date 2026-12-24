-- The motorbike crash on the Flüelapassstrasse became two games of points: the Rega's crew ('toeff-unfall') and the patrol
-- ('toeff-unfall-polizei', js/missions-data-toeff.js) were judged by time before. So new lists (board: '...-2'), the old
-- ones closed as 20261105120000_leaderboards.sql says (their runs kept, no longer ranked). And two new missions of the
-- police (js/missions-data-polizei.js): the pursuit and the tracking dog.
-- The limits: the best a bot without a fault makes, and half as much again and more; the times what a run takes at the very least.

insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('toeff-unfall-2', 'toeff-unfall', 'score', 120000, 1800000, 6000),
  ('toeff-unfall-polizei-2', 'toeff-unfall-polizei', 'score', 180000, 1800000, 4000),
  ('polizei-verfolgung-1', 'polizei-verfolgung', 'score', 40000, 1800000, 4800),
  ('polizei-spuerhund-1', 'polizei-spuerhund', 'score', 120000, 1800000, 6300)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;

update public.boards set ranked = false where id = 'toeff-unfall-1';
update public.boards set ranked = false where id = 'toeff-unfall-polizei-1';
