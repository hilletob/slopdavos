-- The drone watch at Frauenkirch (js/missions-data-airguard.js) has a list of its own. The limits: a clean run with the multiplier at five all
-- the way comes to about 80000 points, more with the racers the carrier sends out; five waves take some three minutes, seven at the most.
insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('drohnenabwehr-1', 'drohnenabwehr', 'score', 60000, 3600000, 120000)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;
