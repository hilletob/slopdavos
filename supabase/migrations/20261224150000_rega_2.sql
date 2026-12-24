-- The Rega's rescue on the Jakobshorn became a game of points: the signs, one skid on the slope, the calm flight home
-- ('rega-rettung', js/missions-data-rega.js), judged by time before. So a new list (board: 'rega-rettung-2'), the old one
-- closed as 20261105120000_leaderboards.sql says (its runs kept, no longer ranked). And a new mission of the Rega: the
-- avalanche at the Hanengretji ('rega-lawine').
-- The limits: the best a bot without a fault makes, and half as much again and more; the times what a run takes at the very least.

insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('rega-rettung-2', 'rega-rettung', 'score', 120000, 1800000, 4500),
  ('rega-lawine-1', 'rega-lawine', 'score', 120000, 1800000, 4500)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;

update public.boards set ranked = false where id = 'rega-rettung-1';
