-- Clearing snow became a game of points: the shovel at Dischmastrasse 19 and the rotary blower on the Bündastrasse
-- (js/missions-data-snowwork.js) and the plough over the Wolfgang (js/missions-data-plough.js) were judged by time before. So
-- new lists (board: 'snow-shovel-2', 'snow-blower-2', 'wolfgang-plough-2'), the old ones closed as
-- 20261105120000_leaderboards.sql says (their runs kept, no longer ranked).
-- The limits: the best a bot without a fault makes, and about a third more.

insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('snow-shovel-2', 'snow-shovel', 'score', 50000, 3600000, 6500),
  ('snow-blower-2', 'snow-blower', 'score', 120000, 3600000, 9500),
  ('wolfgang-plough-2', 'wolfgang-plough', 'score', 240000, 3600000, 6500)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;

update public.boards set ranked = false where id = 'snow-shovel-1';
update public.boards set ranked = false where id = 'snow-blower-1';
-- (this one was made on demand, if anybody played it: supabase/migrations/*_boards_on_demand.sql)
update public.boards set ranked = false where id in ('wolfgang-plough-1');
