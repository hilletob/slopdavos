-- The avalanche blasting below the Salezer Horn (js/missions-data-avalancheur.js) became a game of points: it was judged by time
-- before. The speed skating (js/missions-data-skating.js) is 1000 m in a pair now, not two laps alone; the curling
-- (js/missions-data-curling.js) a match, not eight stones alone; the T-bar's
-- attendant (js/missions-data-tbar.js) works for points, it counted the skiers; the night
-- shift on the Dischma trail (js/missions-data-loipe.js) too, it was judged by time.
-- So new lists, the old ones closed as 20261105120000_leaderboards.sql says (their runs kept, no longer ranked).
-- The limits: about twice the gold medal, well above what a bot without a fault makes.

insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('lawinen-sprengen-2', 'lawinen-sprengen', 'score', 30000, 900000, 30000),
  ('speed-skating-2', 'speed-skating', 'time', 65000, 600000, null),
  ('curling-2', 'curling', 'score', 60000, 1800000, 9000),
  ('tbar-attendant-2', 'tbar-attendant', 'score', 120000, 1800000, 5000),
  ('dischma-loipe-2', 'dischma-loipe', 'score', 200000, 3600000, 17000)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;

update public.boards set ranked = false where id = 'lawinen-sprengen-1';
update public.boards set ranked = false where id = 'speed-skating-1';
update public.boards set ranked = false where id = 'curling-1';
update public.boards set ranked = false where id = 'tbar-attendant-1';
update public.boards set ranked = false where id = 'dischma-loipe-1';
