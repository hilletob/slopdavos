-- More of what the players get up to (js/play-stats.js COUNTS): nights in the camper, crashes, height skied down and the rest,
-- as plain counts in the device lines beside the ways of travel; their sums on the statistics page, with every way of travel
-- instead of the first twelve; and two more groups on the heat map (js/heat-trail.js HEAT_MARKS): 5 where it crashed, 6 where a
-- night was spent in the camper. Until this is applied the server drops the counts and the marks, and the game keeps the counts on the device.

-- One device's line, tidied: as before, and the counts
create or replace function public.stats_line(line jsonb) returns jsonb
  language sql immutable security definer set search_path = '' as $$
  select jsonb_build_object(
    'at', public.stats_count(line->'at'),
    'playMs', public.stats_count(line->'playMs'),
    'sessions', public.stats_count(line->'sessions'),
    'modes', coalesce((
      select jsonb_object_agg(m.key, jsonb_build_object('ms', public.stats_count(m.value->'ms'), 'm', public.stats_count(m.value->'m')))
      from (select * from jsonb_each(case when jsonb_typeof(line->'modes') = 'object' then line->'modes' else '{}' end) limit 40) m
      where m.key ~ '^[a-z-]{1,24}$' and jsonb_typeof(m.value) = 'object'
    ), '{}'),
    'counts', coalesce((
      select jsonb_object_agg(c.key, public.stats_count(c.value))
      from (select * from jsonb_each(case when jsonb_typeof(line->'counts') = 'object' then line->'counts' else '{}' end) limit 40) c
      where c.key ~ '^[a-z-]{1,24}$' and public.stats_count(c.value) > 0
    ), '{}'))
$$;

-- The heat map's marks
alter table public.heat_cells drop constraint if exists heat_cells_g_check;
alter table public.heat_cells add constraint heat_cells_g_check check (g between 0 and 6);

create or replace function public.heat_add(cells jsonb) returns integer
  language plpgsql security definer set search_path = '' as $$
declare
  uid constant uuid := auth.uid();
  today constant date := (now() at time zone 'utc')::date;
  day_limit constant integer := 60000;
  n_cells integer;
  used integer;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if jsonb_typeof(cells) <> 'array' or jsonb_array_length(cells) % 4 <> 0 or jsonb_array_length(cells) > 8000 then
    raise exception 'bad cells';
  end if;
  n_cells := jsonb_array_length(cells) / 4;
  if n_cells = 0 then return 0; end if;
  insert into public.heat_quota as q (user_id, day, sent) values (uid, today, n_cells)
    on conflict (user_id, day) do update set sent = q.sent + n_cells where q.sent + n_cells <= day_limit
    returning q.sent into used;
  if used is null then return 0; end if;
  -- (the days before: nothing reads them)
  delete from public.heat_quota q where q.user_id = uid and q.day < today;
  insert into public.heat_cells as c (g, ix, iz, n)
    select v.cg, v.cx, v.cz, sum(least(v.cn, 20))
    from (
      select (cells->>(i * 4))::integer as cg, (cells->>(i * 4 + 1))::integer as cx,
             (cells->>(i * 4 + 2))::integer as cz, (cells->>(i * 4 + 3))::integer as cn
      from generate_series(0, n_cells - 1) i
    ) v
    where v.cg between 0 and 6 and v.cx between 0 and 1312 and v.cz between 0 and 1012 and v.cn >= 1
    group by v.cg, v.cx, v.cz
    on conflict (g, ix, iz) do update set n = c.n + excluded.n;
  return n_cells;
end $$;

-- The numbers of the statistics page: as before, and all the ways of travel and the counts
create or replace function public.stats_page() returns jsonb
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
  ),
  lines as (
    select d.value as line
    from public.saves s
    cross join lateral jsonb_each(case when jsonb_typeof(s.stats) = 'object' then s.stats else '{}'::jsonb end) d
  ),
  travel as (
    select m.key as kind, sum(public.stats_count(m.value->'ms')) as ms, sum(public.stats_count(m.value->'m')) as metres
    from lines
    cross join lateral jsonb_each(case when jsonb_typeof(line->'modes') = 'object' then line->'modes' else '{}'::jsonb end) m
    where m.key ~ '^[a-z-]{1,24}$'
    group by m.key
  ),
  counted as (
    select c.key, sum(public.stats_count(c.value)) as n
    from lines
    cross join lateral jsonb_each(case when jsonb_typeof(line->'counts') = 'object' then line->'counts' else '{}'::jsonb end) c
    where c.key ~ '^[a-z-]{1,24}$'
    group by c.key
  )
  select public.global_stats() || jsonb_build_object(
    'travel', coalesce((
      select jsonb_agg(jsonb_build_object('kind', kind, 'hours', round(ms / 3600000.0, 2), 'km', round(metres / 1000.0, 1)) order by metres desc)
      from (select * from travel where metres > 0 order by metres desc limit 40) t
    ), '[]'::jsonb),
    'counts', coalesce((select jsonb_object_agg(key, n) from (select * from counted where n > 0 order by n desc limit 60) c), '{}'::jsonb),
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
