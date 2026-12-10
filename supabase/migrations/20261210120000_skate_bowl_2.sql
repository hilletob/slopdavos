-- The Schüssla played like the skate games (js/missions-data-sport.js, 2026-12-10): the board pumps by itself, flips,
-- grabs, grinds, manuals and specials, a combo's points times its number of tricks. A new balance, so a new list
-- (board: 'skate-bowl-2'), the old one closed as 20261105120000_leaderboards.sql says (its runs kept, no longer ranked).
-- The cap: a long combo linked by manuals reaches far above gold (≥ 2 × gold, tests/leaderboard.test.mjs).

insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('skate-bowl-2', 'skate-bowl', 'score', 15000, 3600000, 400000)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;

update public.boards set ranked = false where id = 'skate-bowl-1';
