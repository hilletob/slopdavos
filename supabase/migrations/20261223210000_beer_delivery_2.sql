-- The beer round changed (js/missions-data-local.js board: 'beer-delivery-2'): it starts at the brewery's gate, the BOX takes
-- two crates and every broken bottle costs a second and a half. So a new list, the old one closed as
-- 20261105120000_leaderboards.sql says (its runs kept, no longer ranked).

insert into public.boards (id, mission, kind, min_ms, max_ms) values
  ('beer-delivery-2', 'beer-delivery', 'time', 153000, 1800000)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, ranked = true;

update public.boards set ranked = false where id = 'beer-delivery-1';
