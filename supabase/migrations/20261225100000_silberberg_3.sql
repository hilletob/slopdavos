-- The Silberberg's two missions rebuilt (js/missions-data-mine.js): the ore shift is three blasts, the ore gathered under
-- falling stones and the ride out on the cart; the tour with Jöri, timed until now, is judged by points. New games, so new
-- lists (board: 'silberberg-mine-3', 'silberberg-tour-2'), the old ones closed as 20261105120000_leaderboards.sql says (their
-- runs kept, no longer ranked).
-- The limits: ore about twice what a bot without a fault makes (3200); the tour cannot give more than 1600.

insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('silberberg-mine-3', 'silberberg-mine', 'score', 120000, 3600000, 6000),
  ('silberberg-tour-2', 'silberberg-tour', 'score', 90000, 3600000, 2800)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;

update public.boards set ranked = false where id = 'silberberg-mine-2';
-- (this one was made on demand, if anybody played it: supabase/migrations/*_boards_on_demand.sql)
update public.boards set ranked = false where id in ('silberberg-tour-1');
