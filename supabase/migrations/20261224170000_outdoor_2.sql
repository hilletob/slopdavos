-- The Alpenrosen below the Strelaberg (js/missions-data-alpenrosen.js) and the post boxes (js/missions-data-post.js) became games of
-- points, both were judged by time before; the snowshoes on the Junkerboden became the hare's track (js/missions-data-snowshoe.js),
-- with other points. So new lists (board: 'alpine-roses-2', 'snowshoe-junkerboden-2', 'post-boxes-2'), the old ones closed as
-- 20261105120000_leaderboards.sql says (their runs kept, no longer ranked).
-- The limits: the best a bot without a fault makes, and about a third more.

insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('alpine-roses-2', 'alpine-roses', 'score', 40000, 3600000, 12000),
  ('snowshoe-junkerboden-2', 'snowshoe-junkerboden', 'score', 120000, 3600000, 14300),
  ('post-boxes-2', 'post-boxes', 'score', 240000, 3600000, 12500)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;

update public.boards set ranked = false where id = 'alpine-roses-1';
update public.boards set ranked = false where id = 'snowshoe-junkerboden-1';
-- (this one was opened on demand, *_boards_on_demand.sql, if anybody ever started the mission)
update public.boards set ranked = false where id in ('post-boxes-1');
