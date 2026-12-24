-- Trains call at Kongress/Eisstadion during the WEF only, so the RhB driver's run has two stops instead of three
-- (js/missions-data-fun.js RHB_DRIVE): 500 points at the most instead of 750, so a new list (js/missions-data-fun.js board:
-- 'rhb-driver-2'), the old one closed as 20261105120000_leaderboards.sql says (its runs kept, no longer ranked).

insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('rhb-driver-2', 'rhb-driver', 'score', 15000, 3600000, 1600)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;

update public.boards set ranked = false where id = 'rhb-driver-1';
