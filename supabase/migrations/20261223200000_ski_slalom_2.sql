-- The skis got real edges (js/missions-data-snow.js stepRider: they skid, and no longer drive the rider forward across the
-- slope): the slalom is a slower and different race, so a new list (js/missions-data-snow.js board: 'ski-slalom-2'), the
-- old one closed as 20261105120000_leaderboards.sql says (its runs kept, no longer ranked).

insert into public.boards (id, mission, kind, min_ms, max_ms) values
  ('ski-slalom-2', 'ski-slalom', 'time', 25000, 1800000)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, ranked = true;

update public.boards set ranked = false where id = 'ski-slalom-1';
