-- Davos Nordic is a knock-out sprint now (js/missions-data-nordic.js): a list of its own, the old 4.3 km race's is closed. The limits:
-- 6000 points for the win, at most twelve clean bends of 40 and three quick starts of 100: 6780; no quarter-final is over within a minute.
insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('davos-nordic-2', 'davos-nordic', 'score', 60000, 3600000, 12000)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;
update public.boards set ranked = false where id = 'davos-nordic-1';
