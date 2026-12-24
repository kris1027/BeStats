-- Spec 0001 AC-3, AC-4 and AC-5: the behavioural half of the security
-- boundary. 020 proves the lock is shaped right; this one tries the door.
--
-- Acting as a user means two settings together: the Postgres role, which is
-- what `to authenticated` matches, and the JWT claim, which is what
-- auth.uid() reads. Setting only one of them would prove nothing.
--
-- `set local` confines both to this transaction, which is rolled back.

begin;
select plan(62);

-- User A and user B come from supabase/seed.sql.
-- A owns: movie 603 and 27205, show 1396 and 1399, episodes 62085 to 62087 and 62131,
--         games 1942 and 119133.
-- B owns: movie 603, show 1396, episode 63056, game 1942.

set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
set local role authenticated;

-- Reading: user A sees their own rows and none of user B's. Row level
-- security filters rather than errors, so the proof is a count of zero.
select is(
  (select count(*) from public.user_movie_state
   where user_id = '22222222-2222-2222-2222-222222222222'),
  0::bigint,
  'user A reads none of user B movie rows'
);
select is(
  (select count(*) from public.user_show_state
   where user_id = '22222222-2222-2222-2222-222222222222'),
  0::bigint,
  'user A reads none of user B show rows'
);
select is(
  (select count(*) from public.user_episode_state
   where user_id = '22222222-2222-2222-2222-222222222222'),
  0::bigint,
  'user A reads none of user B episode rows'
);

-- An unqualified read must not leak either: every row A can see is A's own.
-- This catches a policy that filters on the wrong column.
select is(
  (select count(*) from public.user_movie_state
   where user_id <> '11111111-1111-1111-1111-111111111111'),
  0::bigint,
  'every movie row visible to user A belongs to user A'
);
select ok(
  (select count(*) from public.user_movie_state) > 0,
  'user A can still see their own movie rows, so the zero counts above are not an empty table'
);

-- The same leak check on the other two tables. A policy that filters on the
-- wrong column would still pass the targeted counts above, because those name
-- user B explicitly; only an unqualified read catches it.
select is(
  (select count(*) from public.user_show_state
   where user_id <> '11111111-1111-1111-1111-111111111111'),
  0::bigint,
  'every show row visible to user A belongs to user A'
);
select ok(
  (select count(*) from public.user_show_state) > 0,
  'user A can still see their own show rows'
);
select is(
  (select count(*) from public.user_episode_state
   where user_id <> '11111111-1111-1111-1111-111111111111'),
  0::bigint,
  'every episode row visible to user A belongs to user A'
);
select ok(
  (select count(*) from public.user_episode_state) > 0,
  'user A can still see their own episode rows'
);

-- Writing into someone else's space. An insert carrying user B's id is
-- refused outright by the insert policy's with check clause.
select throws_ok(
  $$insert into public.user_movie_state (user_id, movie_id)
    values ('22222222-2222-2222-2222-222222222222', 999)$$,
  '42501',
  null,
  'user A cannot insert a movie row owned by user B'
);
select throws_ok(
  $$insert into public.user_show_state (user_id, show_id)
    values ('22222222-2222-2222-2222-222222222222', 999)$$,
  '42501',
  null,
  'user A cannot insert a show row owned by user B'
);
select throws_ok(
  $$insert into public.user_episode_state
      (user_id, episode_id, show_id, season_number, episode_number)
    values ('22222222-2222-2222-2222-222222222222', 999, 999, 1, 1)$$,
  '42501',
  null,
  'user A cannot insert an episode row owned by user B'
);

-- Updating and deleting someone else's rows affects nothing. These do not
-- raise: the rows are invisible, so each statement simply matches zero rows.
--
-- Note that the proof has to come after `reset role` below. Asserting from
-- inside user A's session that user B's row is unchanged would be a tautology,
-- because user A cannot see that row either way, so the query would return
-- nothing whether the update had worked or not.
update public.user_movie_state set rating = 1
  where user_id = '22222222-2222-2222-2222-222222222222';

update public.user_show_state set created_at = '2000-01-01T00:00:00Z'
  where user_id = '22222222-2222-2222-2222-222222222222';
delete from public.user_show_state
  where user_id = '22222222-2222-2222-2222-222222222222';
update public.user_episode_state set rating = 1
  where user_id = '22222222-2222-2222-2222-222222222222';
delete from public.user_episode_state
  where user_id = '22222222-2222-2222-2222-222222222222';
delete from public.user_movie_state
  where user_id = '22222222-2222-2222-2222-222222222222';

-- Spec 0020 AC-20: the tracking view and functions reach the caller's own
-- rows only. Both users track 1396, so a leak would have something to show.
select is(
  (select count(*)::int from public.user_tracked_shows
   where user_id = '22222222-2222-2222-2222-222222222222'),
  0,
  'user A reads none of user B''s tracked shows through the view'
);
select throws_ok(
  $$ select public.restore_show_tracking(1396, '2020-01-01T00:00:00Z') $$,
  'P0002', 'already_tracked',
  'a restore on a show id user B tracks only reaches user A''s own row'
);

-- Back to the privileged role to confirm user B's rows are all still there.
reset role;
reset request.jwt.claims;

select is(
  (select count(*) from public.user_movie_state
   where user_id = '22222222-2222-2222-2222-222222222222'),
  1::bigint,
  'user B movie row survived user A delete attempt'
);
select is(
  (select rating from public.user_movie_state
   where user_id = '22222222-2222-2222-2222-222222222222' and movie_id = 603),
  null::smallint,
  'user B movie rating was not changed by user A update attempt'
);
select is(
  (select count(*) from public.user_show_state
   where user_id = '22222222-2222-2222-2222-222222222222'),
  1::bigint,
  'user B show row survived user A delete and update attempts'
);
select is(
  (select created_at = updated_at from public.user_show_state
   where user_id = '22222222-2222-2222-2222-222222222222' and show_id = 1396),
  true,
  'user B show row was not changed by user A'
);
select is(
  (select count(*) from public.user_episode_state
   where user_id = '22222222-2222-2222-2222-222222222222'),
  1::bigint,
  'user B episode row survived user A delete attempt'
);
-- AC-3 asks for all four commands on all three tables. Update on episodes is
-- the one the matrix is otherwise missing.
select is(
  (select rating from public.user_episode_state
   where user_id = '22222222-2222-2222-2222-222222222222' and episode_id = 63056),
  9::smallint,
  'user B episode rating was not changed by user A update attempt'
);

-- AC-5: a user cannot hand their own row to somebody else. This is what the
-- update policy's with check clause exists for; without it the row would
-- simply move.
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
set local role authenticated;

select throws_ok(
  $$update public.user_movie_state
      set user_id = '22222222-2222-2222-2222-222222222222'
    where movie_id = 603$$,
  '42501',
  null,
  'user A cannot reassign their own movie row to user B'
);
select throws_ok(
  $$update public.user_episode_state
      set user_id = '22222222-2222-2222-2222-222222222222'
    where episode_id = 62085$$,
  '42501',
  null,
  'user A cannot reassign their own episode row to user B'
);

-- AC-4, behavioural half. A signed out visitor arrives as `anon`, which holds
-- no privilege at all, so the refusal is a permission error rather than an
-- empty result. It therefore survives row level security being switched off.
reset role;
reset request.jwt.claims;
set local role anon;

select throws_ok(
  $$select * from public.user_movie_state$$,
  '42501',
  null,
  'anon cannot read movie state at all'
);
select throws_ok(
  $$insert into public.user_episode_state
      (user_id, episode_id, show_id, season_number, episode_number)
    values ('11111111-1111-1111-1111-111111111111', 1, 1, 1, 1)$$,
  '42501',
  null,
  'anon cannot write episode state at all'
);

reset role;
reset request.jwt.claims;

-- A token that carries the authenticated role but no `sub`, which is what a
-- malformed or partly stripped JWT looks like. auth.uid() is then null, so
-- every policy predicate is null rather than true and nothing is visible. The
-- danger this rules out is a predicate that treats a missing subject as a
-- match.
set local request.jwt.claims = '{"role":"authenticated"}';
set local role authenticated;

select is(
  (
    select (select count(*) from public.user_movie_state)
         + (select count(*) from public.user_show_state)
         + (select count(*) from public.user_episode_state)
  ),
  0::bigint,
  'a session with no subject claim sees no row in any table'
);
select throws_ok(
  $$insert into public.user_movie_state (user_id, movie_id)
    values ('11111111-1111-1111-1111-111111111111', 999)$$,
  '42501',
  null,
  'a session with no subject claim cannot write either'
);

-- Spec 0024 AC-10: the same door on `user_game_state`. Both users hold game
-- 1942, so a leak or a cross user write would have something to hit.
reset role;
reset request.jwt.claims;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
set local role authenticated;

select is(
  (select count(*) from public.user_game_state
   where user_id = '22222222-2222-2222-2222-222222222222'),
  0::bigint,
  'user A reads none of user B game rows'
);
select is(
  (select count(*) from public.user_game_state
   where user_id <> '11111111-1111-1111-1111-111111111111'),
  0::bigint,
  'every game row visible to user A belongs to user A'
);
select ok(
  (select count(*) from public.user_game_state) = 2,
  'user A still sees their own two game rows'
);
select throws_ok(
  $$insert into public.user_game_state (user_id, game_id, status)
    values ('22222222-2222-2222-2222-222222222222', 999, 'want_to_play')$$,
  '42501',
  null,
  'user A cannot insert a game row owned by user B'
);

select results_eq(
  $$with changed as (
      update public.user_game_state set status = 'finished'
        where user_id = '22222222-2222-2222-2222-222222222222'
      returning 1)
    select count(*) from changed$$,
  $$values (0::bigint)$$,
  'user A updating user B game rows affects zero rows'
);
select results_eq(
  $$with removed as (
      delete from public.user_game_state
        where user_id = '22222222-2222-2222-2222-222222222222'
      returning 1)
    select count(*) from removed$$,
  $$values (0::bigint)$$,
  'user A deleting user B game rows affects zero rows'
);

-- AC-6 and AC-10: handing one's own game to B is refused by the trigger's
-- identity lock, before the update policy's check would see it.
select throws_ok(
  $$update public.user_game_state
      set user_id = '22222222-2222-2222-2222-222222222222'
    where game_id = 119133$$,
  'BS003', 'game_identity_locked',
  'user A cannot hand their own game to user B'
);

reset role;
reset request.jwt.claims;

select is(
  (select user_id from public.user_game_state where game_id = 119133),
  '11111111-1111-1111-1111-111111111111'::uuid,
  'user A''s game stays theirs'
);
select is(
  (select count(*) from public.user_game_state
   where user_id = '22222222-2222-2222-2222-222222222222'),
  1::bigint,
  'user B game row survived user A delete attempt'
);
select is(
  (select status::text from public.user_game_state
   where user_id = '22222222-2222-2222-2222-222222222222' and game_id = 1942),
  'want_to_play',
  'user B game row was not changed by user A update attempt'
);

set local role anon;

select throws_ok(
  $$select * from public.user_game_state$$,
  '42501',
  null,
  'anon cannot read game state at all'
);
select throws_ok(
  $$insert into public.user_game_state (user_id, game_id, status)
    values ('11111111-1111-1111-1111-111111111111', 1, 'want_to_play')$$,
  '42501',
  null,
  'anon cannot write game state at all'
);

-- The positive half of the boundary. Every assertion above is a refusal, and a
-- policy that refused everything would pass all of them while making the
-- application unusable. This proves the door still opens for its owner.
reset role;
reset request.jwt.claims;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
set local role authenticated;

select lives_ok(
  $$delete from public.user_movie_state where movie_id = 27205$$,
  'user A can delete their own movie row'
);
select is(
  (select count(*) from public.user_movie_state
   where user_id = '11111111-1111-1111-1111-111111111111' and movie_id = 27205),
  0::bigint,
  'the row user A deleted is really gone'
);

-- Spec 0024 AC-9: the same for games, so four owner policies that refused
-- everything could not pass the game refusals above.
select lives_ok(
  $$insert into public.user_game_state (user_id, game_id, status)
    values ('11111111-1111-1111-1111-111111111111', 999, 'want_to_play')$$,
  'user A can add a game of their own'
);
select lives_ok(
  $$delete from public.user_game_state where game_id = 1942$$,
  'user A can delete their own game row'
);
select is(
  (select count(*) from public.user_game_state
   where user_id = '11111111-1111-1111-1111-111111111111' and game_id = 1942),
  0::bigint,
  'the game row user A deleted is really gone'
);

reset role;
-- Spec 0042 AC-18: the social tables are refused outright, even for rows of the
-- caller's own. A read would show a sender that they were declined.
insert into public.user_follows (user_id, followed_id, status)
values ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'declined');
set local role authenticated;

select throws_ok('select 1 from public.user_follows', '42501', null, 'user A cannot read follows, their own included');
select throws_ok(
  $$insert into public.user_follows (user_id, followed_id, status, approved_at)
    values ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'approved', now())$$,
  '42501', null, 'user A cannot write themselves an approved follow'
);
select throws_ok($$update public.user_follows set status = 'approved', approved_at = now()$$, '42501', null, 'user A cannot approve their own request');
select throws_ok('delete from public.user_follows', '42501', null, 'user A cannot delete follows directly');
select throws_ok('select 1 from public.user_blocks', '42501', null, 'user A cannot read blocks');
select throws_ok(
  $$insert into public.user_blocks (user_id, blocked_id)
    values ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')$$,
  '42501', null, 'user A cannot insert a block directly'
);
select throws_ok('update public.user_blocks set created_at = now()', '42501', null, 'user A cannot update blocks');
select throws_ok('delete from public.user_blocks', '42501', null, 'user A cannot delete blocks directly');
select throws_ok('select 1 from public.user_follow_log', '42501', null, 'user A cannot read the follow log');
select throws_ok(
  $$insert into public.user_follow_log (user_id) values ('11111111-1111-1111-1111-111111111111')$$,
  '42501', null, 'user A cannot insert a log entry'
);
select throws_ok('update public.user_follow_log set created_at = now()', '42501', null, 'user A cannot age the log to pass the cap');
select throws_ok('delete from public.user_follow_log', '42501', null, 'user A cannot clear the log to pass the cap');
select throws_ok('select 1 from public.profile_lookup_log', '42501', null, 'user A cannot read the lookup log');
select throws_ok(
  $$insert into public.profile_lookup_log (user_id) values ('22222222-2222-2222-2222-222222222222')$$,
  '42501', null, 'user A cannot use up user B''s lookups'
);
select throws_ok('update public.profile_lookup_log set created_at = now()', '42501', null, 'user A cannot age the lookup log');
select throws_ok('delete from public.profile_lookup_log', '42501', null, 'user A cannot clear the lookup log');
select throws_ok($$select 1 from public.get_profile('isolation_b')$$, '42501', null, 'user A cannot read a profile around the lookup cap');

reset role;
-- Spec 0045 AC-11: `my_profile()` runs with its owner's rights, so row level
-- security does not hold it; only the caller's own id does. 260 has the rest.
insert into public.profiles (user_id, username)
values
  ('11111111-1111-1111-1111-111111111111', 'isolation_a'),
  ('22222222-2222-2222-2222-222222222222', 'isolation_b');
set local role authenticated;
select results_eq(
  'select username::text from public.my_profile()',
  array['isolation_a'],
  'user A gets their own profile from my_profile() and no other'
);
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select results_eq(
  'select username::text from public.my_profile()',
  array['isolation_b'],
  'and user B gets theirs'
);

reset role;

select * from finish();
rollback;
