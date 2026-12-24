-- Four missions in the town became new games with points of their own: the raclette counter (js/missions-data-raclette.js), the
-- night behind the Ex Bar (js/missions-data-exbar.js), the Gipfeli round by bike (js/missions-data-gipfeli.js) and the party at
-- the Bolgenschanze (js/missions-data-apres.js). So new lists, the old ones closed as 20261105120000_leaderboards.sql says
-- (their runs kept, no longer ranked).
-- The limits: more than twice the gold medal, above what a bot without a fault makes.

insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('raclette-kaech-2', 'raclette-kaech', 'score', 100000, 3600000, 22000),
  ('shots-ex-bar-2', 'shots-ex-bar', 'score', 90000, 3600000, 18000),
  ('gipfeli-weber-2', 'gipfeli-weber', 'score', 60000, 3600000, 9500),
  ('apres-bolgenschanze-2', 'apres-bolgenschanze', 'score', 80000, 3600000, 95000),
  -- (the oven's points; the lights in the slide's tube make faster rides)
  ('pizza-heaven-2', 'pizza-heaven', 'score', 60000, 3600000, 4600),
  ('waterslide-race-2', 'waterslide-race', 'time', 12000, 1800000, null)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;

update public.boards set ranked = false where id = 'raclette-kaech-1';
update public.boards set ranked = false where id = 'shots-ex-bar-1';
update public.boards set ranked = false where id = 'gipfeli-weber-1';
update public.boards set ranked = false where id = 'apres-bolgenschanze-1';
update public.boards set ranked = false where id = 'pizza-heaven-1';
update public.boards set ranked = false where id = 'waterslide-race-1';
