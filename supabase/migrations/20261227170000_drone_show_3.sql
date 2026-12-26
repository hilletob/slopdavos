-- The drone show of 1 August, half as long (js/missions-data-drones.js): a show of 95 s gives about half the points, so a new list;
-- the old one stays as it is.
-- The limits: the best the rules give stays below 12 000 points (the cap leaves the room every list has).

insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('drohnenshow-3', 'drohnenshow', 'score', 85000, 3600000, 20000)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;

-- (no longer a list of the game's)
update public.boards set ranked = false where id = 'drohnenshow-2';
