-- The WEF's new mission: the marshaller on the heliport by the lake (js/missions-data-heliport.js), open on the days of the WEF.
-- The limits: the most the rules can give (eight perfect landings at the highest multiplier stay below).

insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('wef-heliport-1', 'wef-heliport', 'score', 180000, 3600000, 40000)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;
