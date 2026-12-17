-- Spec 0042 AC-5 to AC-8: the three library reads. Who may read them, the order
-- they repeat, and how little they say about episodes.
--
-- The people are inserted here, not in supabase/seed.sql, which other suites
-- count on as it is. Everything is rolled back.

begin;
select plan(30);

-- Fixed ids by name, so a test reads as people rather than uuids.
create function pg_temp.uid(p_name text) returns uuid language sql immutable
as $$ select md5('bestats-' || p_name)::uuid $$;

-- Runs one statement as a signed in user, through the same role and claim
-- PostgREST sets, and gives back its first value or the SQLSTATE it failed
-- with. A void function answers an empty string. The role and any write of a
-- failed call are undone with its subtransaction.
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
from unnest(array['owner', 'stranger', 'waiting', 'declined', 'approved', 'removed', 'blocked', 'blocker', 'open', 'other', 'new']) as n;
insert into public.profiles (user_id, username, visibility, visibility_chosen_at)
values
  (pg_temp.uid('owner'), 'owner', 'private', now()),
  (pg_temp.uid('stranger'), 'stranger', 'private', now()),
  (pg_temp.uid('waiting'), 'waiting', 'private', now()),
  (pg_temp.uid('declined'), 'declined', 'private', now()),
  (pg_temp.uid('approved'), 'approved', 'private', now()),
  (pg_temp.uid('removed'), 'removed', 'private', now()),
  (pg_temp.uid('blocked'), 'blocked', 'private', now()),
  (pg_temp.uid('blocker'), 'blocker', 'private', now()),
  (pg_temp.uid('open'), 'open', 'public', now()),
  (pg_temp.uid('other'), 'other', 'public', now()),
  (pg_temp.uid('new'), 'new', 'private', null);
insert into public.user_follows (user_id, followed_id, status, approved_at)
values
  (pg_temp.uid('waiting'), pg_temp.uid('owner'), 'pending', null),
  (pg_temp.uid('declined'), pg_temp.uid('owner'), 'declined', null),
  (pg_temp.uid('approved'), pg_temp.uid('owner'), 'approved', now());
insert into public.user_blocks (user_id, blocked_id)
values (pg_temp.uid('owner'), pg_temp.uid('blocked')), (pg_temp.uid('blocker'), pg_temp.uid('owner'));

-- The triggers own every date, so the rows go in with them off, as 170 does.
set local session_replication_role = replica;
insert into public.user_movie_state
  (user_id, movie_id, in_watchlist, watched_at, rating, watchlisted_at)
values
  (pg_temp.uid('owner'), 1, false, now() - interval '3 days', 9, now()),
  (pg_temp.uid('owner'), 2, false, now() - interval '1 day', null, null),
  (pg_temp.uid('owner'), 4, false, now() - interval '3 days', 4, null),
  (pg_temp.uid('owner'), 3, true, null, null, now() - interval '2 days'),
  (pg_temp.uid('owner'), 5, true, null, null, now() - interval '1 day'),
  (pg_temp.uid('owner'), 6, false, null, null, now());
insert into public.user_show_state (user_id, show_id, tracked_at)
values
  (pg_temp.uid('owner'), 10, now() - interval '9 days'),
  (pg_temp.uid('owner'), 11, now() - interval '5 days'),
  (pg_temp.uid('owner'), 12, now() - interval '7 days'),
  (pg_temp.uid('owner'), 13, now() - interval '5 days');
insert into public.user_episode_state
  (user_id, episode_id, show_id, season_number, episode_number, watched_at, rating)
values
  -- 10: two seasons, a gap, a rating without a watch, and an untouched row
  (pg_temp.uid('owner'), 1001, 10, 1, 1, now() - interval '6 days', 10),
  (pg_temp.uid('owner'), 1002, 10, 1, 2, null, 7),
  (pg_temp.uid('owner'), 1003, 10, 1, 3, now() - interval '4 days', null),
  (pg_temp.uid('owner'), 1004, 10, 1, 4, null, null),
  (pg_temp.uid('owner'), 1021, 10, 2, 1, null, 5),
  -- 12: a special alone, the newest thing watched
  (pg_temp.uid('owner'), 1200, 12, 0, 1, now() - interval '1 day', 8),
  -- 13: an untouched row alone
  (pg_temp.uid('owner'), 1301, 13, 1, 1, null, null),
  -- 99: watched, but not tracked
  (pg_temp.uid('owner'), 9901, 99, 1, 1, now(), 10);
insert into public.user_game_state
  (user_id, game_id, status, rating, added_at, started_at, finished_at)
values
  (pg_temp.uid('owner'), 20, 'want_to_play', null, now() - interval '2 days', null, null),
  (pg_temp.uid('owner'), 21, 'want_to_play', null, now() - interval '1 day', null, null),
  (pg_temp.uid('owner'), 22, 'playing', 8, now(), now() - interval '2 days', null),
  (pg_temp.uid('owner'), 23, 'playing', null, now() - interval '9 days', now() - interval '1 day', null),
  (pg_temp.uid('owner'), 24, 'finished', 6, now(), now(), now() - interval '5 days'),
  (pg_temp.uid('owner'), 25, 'finished', null, now(), null, now() - interval '5 days');
-- Someone else tracks the same titles, with other scores and later times. Each
-- read runs past row level security, so its own filter is all that keeps these
-- out of every result below.
insert into public.user_movie_state (user_id, movie_id, in_watchlist, watched_at, rating)
values (pg_temp.uid('other'), 1, false, now(), 2);
insert into public.user_show_state (user_id, show_id, tracked_at)
values (pg_temp.uid('other'), 10, now());
insert into public.user_episode_state
  (user_id, episode_id, show_id, season_number, episode_number, watched_at, rating)
values
  (pg_temp.uid('other'), 1001, 10, 1, 1, now(), 1),
  (pg_temp.uid('other'), 1009, 10, 1, 9, now(), 1),
  (pg_temp.uid('other'), 1031, 10, 3, 1, now(), 1);
insert into public.user_game_state (user_id, game_id, status, rating, added_at, started_at)
values (pg_temp.uid('other'), 22, 'playing', 1, now(), now());
set local session_replication_role = origin;

-- AC-5, AC-6: the access matrix, all three reads for each person. A refusal is an
-- error, never an empty library.
create function pg_temp.library_of(p_viewer uuid, p_owner uuid) returns text
language sql as $$
  select string_agg(coalesce(pg_temp.run_as(p_viewer,
    format('select count(*) from public.%I(%L)', f, p_owner)), '~'), ' ' order by f)
  from unnest(array['profile_games', 'profile_movies', 'profile_shows']) as f
$$;
select is(
  pg_temp.library_of(pg_temp.uid('owner'), pg_temp.uid('owner')),
  '6 5 4',
  'the owner reads their own'
);
select is(
  pg_temp.library_of(pg_temp.uid('approved'), pg_temp.uid('owner')),
  '6 5 4',
  'so does an approved follower'
);
select is(
  pg_temp.library_of(pg_temp.uid('stranger'), pg_temp.uid('owner')),
  'BS005 BS005 BS005',
  'refused: stranger'
);
select is(
  pg_temp.library_of(pg_temp.uid('waiting'), pg_temp.uid('owner')),
  'BS005 BS005 BS005',
  'refused: waiting'
);
select is(
  pg_temp.library_of(pg_temp.uid('declined'), pg_temp.uid('owner')),
  'BS005 BS005 BS005',
  'refused: declined'
);
select is(
  pg_temp.library_of(pg_temp.uid('removed'), pg_temp.uid('owner')),
  'BS005 BS005 BS005',
  'refused: removed'
);
select is(
  pg_temp.library_of(pg_temp.uid('blocked'), pg_temp.uid('owner')),
  'BS005 BS005 BS005',
  'refused: blocked'
);
select is(
  pg_temp.library_of(pg_temp.uid('blocker'), pg_temp.uid('owner')),
  'BS005 BS005 BS005',
  'refused: blocker'
);
select is(
  pg_temp.library_of(pg_temp.uid('stranger'), pg_temp.uid('nobody')),
  'BS005 BS005 BS005',
  'which is the answer for an account that does not exist'
);
select is(
  pg_temp.library_of(pg_temp.uid('stranger'), pg_temp.uid('new')),
  'BS005 BS005 BS005',
  'and for a profile whose owner has not chosen'
);
select is(
  pg_temp.library_of(pg_temp.uid('stranger'), null),
  'BS005 BS005 BS005',
  'and for no account at all'
);
select is(
  pg_temp.library_of(pg_temp.uid('stranger'), pg_temp.uid('open')),
  '0 0 0',
  'a public profile with nothing in it is empty, not refused'
);
select is(
  pg_temp.library_of(null, pg_temp.uid('open')),
  '42501 42501 42501',
  'and nothing is read without a caller'
);
select is(
  pg_temp.run_as(pg_temp.uid('owner'), $$select public.set_profile_visibility('public')$$),
  '',
  'the owner goes public'
);
select is(
  pg_temp.library_of(pg_temp.uid('stranger'), pg_temp.uid('owner')),
  '6 5 4',
  'and a stranger reads all three'
);
select is(
  pg_temp.library_of(pg_temp.uid('blocked'), pg_temp.uid('owner')),
  'BS005 BS005 BS005',
  'but the blocked person still reads none'
);

-- AC-7: positions repeat the owner's order, newest first and then by id, within
-- each state. Movie 6 is neither planned nor watched, so it is not there.
select is(
  pg_temp.run_as(pg_temp.uid('stranger'), $$select string_agg(concat_ws(' ', m.state, m.list_position, m.movie_id, coalesce(m.rating::text, '~')), ', ' order by m.state, m.list_position) from public.profile_movies(pg_temp.uid('owner')) as m$$),
  'planned 1 5 ~, planned 2 3 ~, watched 1 2 ~, watched 2 1 9, watched 3 4 4',
  'movies'
);
select is(
  pg_temp.run_as(pg_temp.uid('stranger'), $$select string_agg(concat_ws(' ', g.status::text, g.list_position, g.game_id, coalesce(g.rating::text, '~')), ', ' order by g.status, g.list_position) from public.profile_games(pg_temp.uid('owner')) as g$$),
  'want_to_play 1 21 ~, want_to_play 2 20 ~, playing 1 23 ~, playing 2 22 8, finished 1 24 6, finished 2 25 ~',
  'games'
);

-- Show 99 is not tracked, so it is not there. The special moves 12 up the watched
-- order alone, as on the owner's own pages.
select is(
  pg_temp.run_as(pg_temp.uid('stranger'), $$select string_agg(s.show_id::text, ' ' order by s.activity_position) from public.profile_shows(pg_temp.uid('owner')) as s$$),
  '10 11 13 12',
  'shows by activity'
);
select is(
  pg_temp.run_as(pg_temp.uid('stranger'), $$select string_agg(s.show_id::text, ' ' order by s.tracked_position) from public.profile_shows(pg_temp.uid('owner')) as s$$),
  '11 13 12 10',
  'shows by when they were tracked'
);
select is(
  pg_temp.run_as(pg_temp.uid('stranger'), $$select string_agg(s.show_id::text, ' ' order by s.watched_position) from public.profile_shows(pg_temp.uid('owner')) as s$$),
  '12 10 11 13',
  'shows by what was last watched'
);
select is(
  pg_temp.run_as(pg_temp.uid('stranger'), $$select string_agg(s.show_id::text, ' ' order by s.activity_position) from public.profile_shows(pg_temp.uid('owner')) as s$$),
  (select string_agg(t.show_id::text, ' ' order by t.last_activity_at desc, t.show_id) from public.user_tracked_shows as t where t.user_id = pg_temp.uid('owner')),
  'which is the order the owner''s own page reads'
);
select is(
  pg_temp.run_as(pg_temp.uid('stranger'), $$select string_agg(concat_ws('/', s.activity_position, s.tracked_position, s.watched_position), ' ' order by s.show_id) from public.profile_shows(pg_temp.uid('owner')) as s$$),
  '1/4/2 2/1/3 4/3/1 3/2/4',
  'every position starts at 1, with no gap'
);

-- AC-8: a summary per regular season. No episode, and no special.
select is(
  pg_temp.run_as(pg_temp.uid('stranger'), $$select s.seasons::text from public.profile_shows(pg_temp.uid('owner')) as s where s.show_id = 10$$)::jsonb,
  $$[{"season_number": 1, "watched_count": 2, "furthest_episode": 3, "rating_sum": 17, "rating_count": 2}, {"season_number": 2, "watched_count": 0, "furthest_episode": null, "rating_sum": 5, "rating_count": 1}]$$::jsonb,
  'ratings count watched or not, and a season with ratings alone has no furthest episode'
);
select is(
  pg_temp.run_as(pg_temp.uid('stranger'), $$select s.seasons::text from public.profile_shows(pg_temp.uid('owner')) as s where s.show_id = 11$$)::jsonb,
  $$[]$$::jsonb,
  'a show with nothing watched has no season'
);
select is(
  pg_temp.run_as(pg_temp.uid('stranger'), $$select s.seasons::text from public.profile_shows(pg_temp.uid('owner')) as s where s.show_id = 12$$)::jsonb,
  $$[]$$::jsonb,
  'nor has one with only a special'
);
select is(
  pg_temp.run_as(pg_temp.uid('stranger'), $$select s.seasons::text from public.profile_shows(pg_temp.uid('owner')) as s where s.show_id = 13$$)::jsonb,
  $$[]$$::jsonb,
  'nor one with an untouched row'
);
select is(
  pg_temp.run_as(pg_temp.uid('stranger'), $$select string_agg(distinct k, ' ' order by k) from public.profile_shows(pg_temp.uid('owner')) as s, jsonb_array_elements(s.seasons) as e, jsonb_object_keys(e) as k$$),
  'furthest_episode rating_count rating_sum season_number watched_count',
  'and a season carries these five keys and no other'
);

-- The two libraries share titles and stay apart.
select is(
  pg_temp.library_of(pg_temp.uid('stranger'), pg_temp.uid('other')),
  '1 1 1',
  'another person on the same titles has only their own rows'
);
select is(
  pg_temp.run_as(pg_temp.uid('stranger'), $$select s.seasons::text from public.profile_shows(pg_temp.uid('other')) as s where s.show_id = 10$$)::jsonb,
  $$[{"season_number": 1, "watched_count": 2, "furthest_episode": 9, "rating_sum": 2, "rating_count": 2}, {"season_number": 3, "watched_count": 1, "furthest_episode": 1, "rating_sum": 1, "rating_count": 1}]$$::jsonb,
  'and only their own episodes in the season summary'
);

select * from finish();
rollback;
