-- Both hockey missions play as the hockey games on a console do (js/missions-data-hockey.js): five against five in the Eisstadion,
-- three against three on the pond, the player always the man with the puck. New games, so new lists (js/missions-data-ice.js
-- board: 'hockey-penalty-3', js/missions-data-outdoor.js board: 'seehofseeli-hockey-3'), the old ones closed as
-- 20261105120000_leaderboards.sql says (their runs kept, no longer ranked).
-- The limits as before: a match lasts three minutes of play and the pond ends at the fifth goal, so its lead is 5 at the most.

insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('hockey-penalty-3', 'hockey-penalty', 'score', 180000, 3600000, 20),
  ('seehofseeli-hockey-3', 'seehofseeli-hockey', 'score', 30000, 3600000, 6)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;

update public.boards set ranked = false where id = 'hockey-penalty-2';
update public.boards set ranked = false where id = 'seehofseeli-hockey-2';
