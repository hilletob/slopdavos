-- The escort at the WEF on its new way (js/missions-data-wef.js): two checkpoints, in Dorf and at the Scalettastrasse, then
-- along the closed Promenade to the entrance; no detour, no radio, 1.4 km in place of 2.7. The points are counted as before
-- (3000 at most) but for another course, so a new list (board: 'wef-escort-2'); the old one is closed, its runs kept, no
-- longer ranked.

insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('wef-escort-2', 'wef-escort', 'score', 60000, 3600000, 6000)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;

update public.boards set ranked = false where id = 'wef-escort-1';
