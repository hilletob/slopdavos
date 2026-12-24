-- The lawn in the Kurpark (js/missions-data-mowing.js) and the refuse round through the Hof quarter (js/missions-data-refuse.js)
-- became games of points: both were judged by time before. So new lists (board: 'lawn-mowing-2', 'garbage-run-2'), the old
-- ones closed as 20261105120000_leaderboards.sql says (their runs kept, no longer ranked).
-- The limits: about twice the gold medal, well above what a bot without a fault makes.

insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('lawn-mowing-2', 'lawn-mowing', 'score', 120000, 3600000, 11000),
  ('garbage-run-2', 'garbage-run', 'score', 180000, 3600000, 10000)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;

update public.boards set ranked = false where id = 'lawn-mowing-1';
update public.boards set ranked = false where id = 'garbage-run-1';
