-- The overall leaderboard counts the francs a player has ever earned (js/economy.js: the wallet's `earned`, in the cloud
-- save's world) instead of the missions' points: the medals and points are gone from the game. The same lines as
-- board_view and points_view (a tie: who joined first). The sum comes from the browser like the save itself, so it is
-- capped at something no honest game reaches. points_view stays for the pages still open on the old version.

create function public.save_earned(world jsonb) returns bigint
  language sql immutable security definer set search_path = '' as $$
  select case when jsonb_typeof(world->'wallet'->'earned') = 'number'
    then least(99999999, greatest(0, floor((world->'wallet'->>'earned')::numeric)))::bigint else 0 end;
$$;

create function public.earned_view(how_many integer default 10, around integer default 2)
  returns table (place integer, name text, earned bigint, is_me boolean, players integer)
  language sql stable security definer set search_path = '' as $$
  with scored as (
    select s.user_id, p.name, p.created_at, public.save_earned(s.world) as earned
    from public.saves s join public.profiles p on p.user_id = s.user_id
  ), ranked as (
    select r.user_id, r.name, r.earned,
      row_number() over (order by r.earned desc, r.created_at, r.user_id) as place,
      count(*) over () as players
    from scored r
    where r.earned > 0
  ), me as (
    select r.place from ranked r where r.user_id = auth.uid()
  )
  select r.place::integer, r.name, r.earned, coalesce(r.user_id = auth.uid(), false), r.players::integer
  from ranked r
  where r.place <= least(greatest(coalesce(how_many, 10), 1), 50)
     or abs(r.place - coalesce((select me.place from me), -1000)) <= least(greatest(coalesce(around, 2), 0), 5)
  order by r.place;
$$;

revoke all on function public.save_earned(jsonb) from public, anon, authenticated;
revoke all on function public.earned_view(integer, integer) from public;
grant execute on function public.earned_view(integer, integer) to anon, authenticated;
