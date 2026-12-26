-- The VIP shuttle at the WEF (js/missions-data-shuttle.js) has a list of its own. The limits: three flights of 700 points at most and 300
-- for the tower's rules are 2400; three flights with their boarding take well over a minute; the mission ends after 14 minutes.
insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('wef-shuttle-1', 'wef-shuttle', 'score', 60000, 3600000, 2400)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;
