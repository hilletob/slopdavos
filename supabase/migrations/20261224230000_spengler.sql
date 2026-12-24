-- The Spengler Cup's new mission: a shift in the festival tent (js/missions-data-spengler.js), open on the days of the cup.
-- The limits: the most the rules can give (a perfect shift of ~4 minutes stays well below).

insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('spengler-festzelt-1', 'spengler-festzelt', 'score', 200000, 3600000, 40000)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;
