-- Both hockey missions became matches on one engine (js/missions-data-hockey.js): the penalty shoot-out in the Eisstadion is now
-- the HCD's match over three periods, judged by the lead instead of the goals, and the pond plays by the same rules (smaller
-- goals, a stronger side). New games, so new lists (js/missions-data-ice.js board: 'hockey-penalty-2',
-- js/missions-data-outdoor.js board: 'seehofseeli-hockey-2'), the old ones closed as 20261105120000_leaderboards.sql says (their
-- runs kept, no longer ranked).
-- The limits: a match lasts three minutes of play and the pond ends at the fifth goal, so its lead is 5 at the most.

insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('hockey-penalty-2', 'hockey-penalty', 'score', 180000, 3600000, 20),
  ('seehofseeli-hockey-2', 'seehofseeli-hockey', 'score', 30000, 3600000, 6)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;

update public.boards set ranked = false where id = 'hockey-penalty-1';
update public.boards set ranked = false where id = 'seehofseeli-hockey-1';
