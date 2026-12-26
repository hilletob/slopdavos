-- The bike race on the rebuilt Chüggelibahn (js/missions-data-bike.js): banked bends, rollers and jumps, and its own way of riding. The
-- times are not those of the old trail, so a new list; the old one stays as it is.
-- The limits: the best the rules give is some 200 s (tests/missions-bike.test.mjs); nobody is down in less than 150 s.

insert into public.boards (id, mission, kind, min_ms, max_ms) values
  ('mtb-race-2', 'mtb-race', 'time', 150000, 1800000)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, ranked = true;

-- (no longer a list of the game's)
update public.boards set ranked = false where id = 'mtb-race-1';
