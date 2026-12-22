-- Spec 0045 AC-2 and AC-11: `my_profile()` answers the caller's own row and
-- nobody else's, with the counts `get_profile` gives a visitor.
--
-- The people are inserted here, not in supabase/seed.sql, which other suites
-- count on as it is. Everything is rolled back.

begin;
select plan(13);

-- Fixed ids by name, so a test reads as people rather than uuids.
create function pg_temp.uid(p_name text) returns uuid language sql immutable
as $$ select md5('bestats-' || p_name)::uuid $$;

-- Runs one statement as a signed in user, through the same role and claim
-- PostgREST sets, and gives back its first value or the SQLSTATE it failed
-- with. The role and any write of a failed call are undone with its
-- subtransaction.
create function pg_temp.run_as(p_user uuid, p_sql text) returns text
language plpgsql as $$
declare
  result text;
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  execute p_sql into result;
  perform set_config('role', 'none', true);
  return result;
exception when others then
  return sqlstate;
end;
$$;

insert into auth.users (id, aud, role, email)
select pg_temp.uid(n), 'authenticated', 'authenticated', n || '@social.test'
from unnest(array['Owner', 'fan', 'waiting', 'declined', 'idol', 'unchosen', 'nameless']) as n;
insert into public.profiles (user_id, username, visibility, visibility_chosen_at)
values
  (pg_temp.uid('Owner'), 'Owner', 'private', now()),
  (pg_temp.uid('fan'), 'fan', 'private', now()),
  (pg_temp.uid('waiting'), 'waiting', 'private', now()),
  (pg_temp.uid('declined'), 'declined', 'private', now()),
  (pg_temp.uid('idol'), 'idol', 'public', now()),
  (pg_temp.uid('unchosen'), 'unchosen', 'private', null);

-- Two watched movies and a planned one; three watched regular episodes, one of
-- them of an untracked show, beside a special and an episode only rated; one
-- tracked show; one finished game and one being played.
insert into public.user_movie_state (user_id, movie_id, in_watchlist, watched_at)
values
  (pg_temp.uid('Owner'), 1, false, now()),
  (pg_temp.uid('Owner'), 2, false, now()),
  (pg_temp.uid('Owner'), 3, true, null),
  (pg_temp.uid('fan'), 1, false, now());
insert into public.user_show_state (user_id, show_id) values (pg_temp.uid('Owner'), 10);
insert into public.user_episode_state
  (user_id, episode_id, show_id, season_number, episode_number, watched_at, rating)
values
  (pg_temp.uid('Owner'), 100, 10, 0, 1, now(), null),
  (pg_temp.uid('Owner'), 101, 10, 1, 1, now(), null),
  (pg_temp.uid('Owner'), 102, 10, 1, 2, now(), 8),
  (pg_temp.uid('Owner'), 103, 10, 1, 3, null, 7),
  (pg_temp.uid('Owner'), 201, 20, 1, 1, now(), null);
insert into public.user_game_state (user_id, game_id, status)
values (pg_temp.uid('Owner'), 5, 'finished'), (pg_temp.uid('Owner'), 6, 'playing');

-- One approved follower, one waiting, one declined, and one followed.
insert into public.user_follows (user_id, followed_id, status, approved_at)
values
  (pg_temp.uid('fan'), pg_temp.uid('Owner'), 'approved', now()),
  (pg_temp.uid('waiting'), pg_temp.uid('Owner'), 'pending', null),
  (pg_temp.uid('declined'), pg_temp.uid('Owner'), 'declined', null),
  (pg_temp.uid('Owner'), pg_temp.uid('idol'), 'approved', now());

select is(
  pg_temp.run_as(pg_temp.uid('Owner'), $$
    select concat_ws(' ', m.username, m.access, m.visibility,
      m.follower_count, m.following_count, m.movies_watched,
      m.episodes_watched, m.shows_tracked, m.games_finished)
    from public.my_profile() as m$$),
  'Owner self private 1 1 2 3 1 1',
  'the caller gets their own row: approved follows only, no special, the untracked show counted'
);
select is(
  pg_temp.run_as(pg_temp.uid('Owner'), $$select m::text from public.my_profile() as m$$),
  pg_temp.run_as(pg_temp.uid('Owner'), $$select g::text from public.get_profile('owner') as g$$),
  'and it equals get_profile on their own name, column for column'
);
select is(
  pg_temp.run_as(pg_temp.uid('fan'), $$
    select concat_ws(' ', g.follower_count, g.following_count, g.movies_watched,
      g.episodes_watched, g.shows_tracked, g.games_finished)
    from public.get_profile('Owner') as g$$),
  pg_temp.run_as(pg_temp.uid('Owner'), $$
    select concat_ws(' ', m.follower_count, m.following_count, m.movies_watched,
      m.episodes_watched, m.shows_tracked, m.games_finished)
    from public.my_profile() as m$$),
  'an approved follower sees the same six counts'
);
select is(
  pg_temp.run_as(pg_temp.uid('fan'), $$select string_agg(m.username, ',') from public.my_profile() as m$$),
  'fan',
  'someone else gets one row, their own'
);
select is(
  pg_temp.run_as(pg_temp.uid('unchosen'), $$
    select concat_ws(' ', m.access, m.follower_count, m.following_count, m.movies_watched,
      m.episodes_watched, m.shows_tracked, m.games_finished)
    from public.my_profile() as m$$),
  'self 0 0 0 0 0 0',
  'a user who has not chosen a visibility still reads their own, with real zeros'
);
select is(
  pg_temp.run_as(pg_temp.uid('nameless'), $$select count(*) from public.my_profile()$$),
  '0',
  'no profile row gives no rows'
);
select is(
  pg_temp.run_as(null, $$select count(*) from public.my_profile()$$),
  '42501',
  'a token with no user is refused'
);

select ok(
  has_function_privilege('authenticated', 'public.my_profile()', 'execute'),
  'authenticated may execute it'
);
select ok(
  not has_function_privilege('anon', 'public.my_profile()', 'execute'),
  'anon may not'
);
select is(
  (select p.proargtypes::text from pg_proc p where p.oid = 'public.my_profile()'::regprocedure),
  '',
  'it takes no argument, so no request can name anyone else'
);
select is_empty(
  $$select t.name from pg_proc p
    cross join unnest(p.proallargtypes) as a(type)
    join lateral (select a.type::regtype::text as name) as t on true
    where p.oid = 'public.my_profile()'::regprocedure
      and t.name ~ '^(date|time)'$$,
  'and returns no time and no date'
);

-- S4 takes `get_profile` away from clients (spec 0044). The card must not care.
revoke execute on function public.get_profile(text) from authenticated;
select is(
  pg_temp.run_as(pg_temp.uid('Owner'), $$select count(*) from public.get_profile('Owner')$$),
  '42501',
  'with get_profile revoked, a client cannot call it'
);
select is(
  pg_temp.run_as(pg_temp.uid('Owner'), $$select m.movies_watched from public.my_profile() as m$$),
  '2',
  'and my_profile still answers'
);

select * from finish();
rollback;
