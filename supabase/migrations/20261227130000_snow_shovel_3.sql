-- The snow shovel at Dischmastrasse 19 has new rules (js/missions-data-snowwork.js): a shorter path, one kind of
-- throw, the plough pushes its ridge into the gate. So a new list (board: 'snow-shovel-3'), the old one closed as
-- 20261105120000_leaderboards.sql says (its runs kept, no longer ranked).
-- The limit: the best a bot without a fault makes, and about a third more.

insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('snow-shovel-3', 'snow-shovel', 'score', 18000, 3600000, 4000)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;

update public.boards set ranked = false where id = 'snow-shovel-2';
