-- The numbers of the statistics page (statistik.html, js/stats-page.js): what global_stats() says, and beside it which
-- missions are done by how many, who leads each leaderboard, how many own each home, all the money earned, how much of
-- the valley anybody has set foot in and on which days the lists' present results were made. The names are the
-- pseudonyms the leaderboards show anyway; everything else are counts, with no player beside them.
-- Until this is applied the page makes do with global_stats(), earned_view() and board_view().

create function public.stats_page() returns jsonb
  language sql stable security definer set search_path = '' as $$
  with done as (
    select e.key as id, count(*) as n
    from public.saves s
    cross join lateral jsonb_each(case when jsonb_typeof(s.progress->'missions') = 'object' then s.progress->'missions' else '{}'::jsonb end) e
    where jsonb_typeof(e.value) = 'object' and e.key ~ '^[a-z0-9-]{1,64}$'
    group by e.key
    order by n desc, id
    limit 150
  ),
  ranked as (
    select b.id, b.mission, b.kind, p.name, s.total_ms, s.score, s.achieved_at,
      row_number() over (partition by b.id order by case when b.kind = 'score' then -s.score else 0 end, s.total_ms, s.achieved_at) as place,
      count(*) over (partition by b.id) as players
    from public.scores s
    join public.boards b on b.id = s.board_id and b.ranked
    join public.profiles p on p.user_id = s.user_id
  ),
  homes as (
    select h.key as id, count(*) as n
    from public.saves s
    cross join lateral jsonb_each(case when jsonb_typeof(s.world->'home'->'owned') = 'object' then s.world->'home'->'owned' else '{}'::jsonb end) h
    where h.key ~ '^[a-z-]{1,24}$'
    group by h.key
    order by n desc, id
    limit 30
  ),
  days as (
    select (s.achieved_at at time zone 'Europe/Zurich')::date as day, count(*) as n
    from public.scores s
    where s.achieved_at > now() - interval '31 days'
    group by 1
  )
  select public.global_stats() || jsonb_build_object(
    'missions', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'players', n) order by n desc, id) from done), '[]'::jsonb),
    'records', coalesce((
      select jsonb_agg(jsonb_build_object('board', id, 'mission', mission, 'kind', kind, 'name', name, 'ms', total_ms, 'score', score, 'players', players) order by players desc, id)
      from ranked where place = 1
    ), '[]'::jsonb),
    'homes', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'owners', n) order by n desc, id) from homes), '[]'::jsonb),
    'days', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'results', n) order by day) from days), '[]'::jsonb),
    'earned', coalesce((select sum(public.save_earned(s.world)) from public.saves s), 0),
    'exploredKm2', round((select count(*) from (select distinct c.ix, c.iz from public.heat_cells c) seen) * 256 / 1000000.0, 2)
  )
$$;

revoke all on function public.stats_page() from public;
grant execute on function public.stats_page() to anon, authenticated;
