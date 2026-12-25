-- The Sertig Schwinget (js/missions-data-schwinget.js): six bouts in the sawdust, open on the day of the feast.
-- The limits: the most the rules can give (six marks of 10.00 are 6000, the feast's extras some 1500 more),
-- with the room above twice the gold medal that every board has (tests/leaderboard.test.mjs).

insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('sertig-schwinget-1', 'sertig-schwinget', 'score', 75000, 3600000, 14000)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;
