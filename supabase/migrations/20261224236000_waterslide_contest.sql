-- The season's end: the waterslide contest at the Bolgen (js/missions-data-waterslide.js), open on the year's last day.
-- The limit: six rounds dry with the best costume, the most waving and the win stay below it.

insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('waterslide-contest-1', 'waterslide-contest', 'score', 30000, 3600000, 15000)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;
