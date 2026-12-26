-- The contest at the Wake Weeks (js/missions-data-wake.js) has a list of its own: the better of two runs. The limits: the best of
-- tests/wake-ride.test.mjs's bots comes to about 30000 points in a run; two runs of four lengths take well over two minutes.
insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('wake-weeks-1', 'wake-weeks', 'score', 90000, 3600000, 60000)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;
