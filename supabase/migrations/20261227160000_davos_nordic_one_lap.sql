-- Davos Nordic is skied over one lap instead of two (js/missions-data-nordic.js): a list of its own, the one over two laps is closed.
-- 6000 points for the win, at most 12000 as before; no quarter-final is over within half a minute.
insert into public.boards (id, mission, kind, min_ms, max_ms, max_score) values
  ('davos-nordic-3', 'davos-nordic', 'score', 30000, 3600000, 12000)
  on conflict (id) do update set kind = excluded.kind, min_ms = excluded.min_ms, max_ms = excluded.max_ms, max_score = excluded.max_score, ranked = true;
update public.boards set ranked = false where id = 'davos-nordic-2';
