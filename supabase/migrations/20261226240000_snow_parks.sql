-- The snow parks (js/snow-park-data.js): the big air has moved down to the Bolgen, on a longer kicker, so it gets a new list; and the
-- slopestyle in the JatzPark, the better of two runs (js/missions-data-slopestyle.js).
insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('big-air-2', 'big-air', 'score', 15000, 3600000, 800),
  ('slopestyle-1', 'slopestyle', 'score', 20000, 3600000, 700)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;

-- (no longer a list of the game's)
update public.boards set ranked = false where id = 'big-air-1';
