-- The RhB driver over the whole line, Davos Laret - Filisur (js/missions-data-fun.js RHB_LINE_MISSION): eight stops of 250 points
-- at the most; the run's time is the real one (the time lapse shortens it), some ten minutes.

insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('rhb-line-1', 'rhb-line', 'score', 240000, 7200000, 3200)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;
