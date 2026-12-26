-- The drone show of 1 August, simpler (js/missions-data-drones.js): the figures come by themselves, the player looks after the wind and
-- the batteries. Points of another kind, so a new list; the old one stays as it is.
-- The limits: the song lasts 194 s; the best the rules give stays below 24 000 points (the cap leaves the room every list has).

insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('drohnenshow-2', 'drohnenshow', 'score', 180000, 3600000, 40000)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;

-- (no longer a list of the game's)
update public.boards set ranked = false where id = 'drohnenshow-1';
