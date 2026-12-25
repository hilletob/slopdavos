-- The Tour de Suisse's mission: in the breakaway down the Flüela road to the finish on the Talstrasse
-- (js/missions-data-tourdesuisse.js), open on the day of the stage.
-- The limits: the most the rules can give is 6000 for the stage win, 900 for the lead, 540 for turns, 60 a bend (13 of them).

insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('tour-de-suisse-1', 'tour-de-suisse', 'score', 60000, 3600000, 13000)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;
