-- The mission of 1 August: the drone show over the Seehofseeli (js/missions-data-drones.js), open on the day of the celebration.
-- The limits: the song lasts 194 s; the best the rules give stays below 80 000 points.

insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('drohnenshow-1', 'drohnenshow', 'score', 180000, 3600000, 100000)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;
