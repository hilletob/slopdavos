-- The summer's missions rebuilt with other points: the ibex hunt on the Schiawang (js/missions-data-ibex.js), the mushrooms in the
-- Dischma forest (js/missions-data-mushrooms.js), the six squirrels of the Eichhörnliplatz (js/missions-data-squirrel.js), the kitchen
-- waste to the biogas plant (js/missions-data-bio.js). So new lists (board: '<id>-2'), the old ones closed as
-- 20261105120000_leaderboards.sql says (their runs kept, no longer ranked).
-- The limits: the most the rules can give.

insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('ibex-hunt-2', 'ibex-hunt', 'score', 30000, 3600000, 4500),
  ('mushroom-hunt-2', 'mushroom-hunt', 'score', 30000, 3600000, 4200),
  ('squirrel-trail-2', 'squirrel-trail', 'score', 200000, 3600000, 12000),
  ('bio-round-2', 'bio-round', 'score', 200000, 3600000, 6000)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;

update public.boards set ranked = false where id = 'ibex-hunt-1';
update public.boards set ranked = false where id = 'mushroom-hunt-1';
update public.boards set ranked = false where id = 'squirrel-trail-1';
update public.boards set ranked = false where id = 'bio-round-1';
