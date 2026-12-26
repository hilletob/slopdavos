-- The horn sledge race on the rebuilt Rinerhorn run (js/missions-data-rinerhorn.js): snow walls, waves and jumps, and its own way of riding.
-- The times are not those of the old run, so a new list; the old one stays as it is.
-- The limits: the best the rules give is some 110 s (tests/missions-rinerhorn.test.mjs); nobody is down in less than 80 s.

insert into public.boards (id, mission, kind, min_ms, max_ms) values
  ('horn-sledge-rinerhorn-2', 'horn-sledge-rinerhorn', 'time', 80000, 1800000)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, ranked = true;

-- (no longer a list of the game's)
update public.boards set ranked = false where id = 'horn-sledge-rinerhorn-1';
