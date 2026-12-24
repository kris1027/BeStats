-- Spec 0042 AC-6, AC-14, AC-15, AC-16 and AC-19: blocking, which also works before the
-- caller's own visibility choice. A blocked person
-- must get the answers an account that does not exist would give, word for word.
--
-- The people are inserted here, not in supabase/seed.sql, which other suites
-- count on as it is. Everything is rolled back.

begin;
select plan(47);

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

-- One line per profile read: access, visibility, followers/following, my
-- follow/their follow, then the four tracking counts. `~` is null, and no row
-- at all is `not found`.
create function pg_temp.seen(p_viewer uuid, p_username text) returns text
language sql as $$
  select coalesce(pg_temp.run_as(p_viewer, format(
    $q$select concat_ws(' ', g.access, coalesce(g.visibility::text, '~'),
         coalesce(g.follower_count::text, '~') || '/' || coalesce(g.following_count::text, '~'),
         coalesce(g.my_follow::text, '~') || '/' || coalesce(g.their_follow::text, '~'),
         coalesce(g.movies_watched::text, '~') || '/' || coalesce(g.episodes_watched::text, '~')
           || '/' || coalesce(g.shows_tracked::text, '~') || '/' || coalesce(g.games_finished::text, '~'))
       from public.find_profile(%L) as g$q$, p_username)), 'not found')
$$;

insert into auth.users (id, aud, role, email)
select pg_temp.uid(n), 'authenticated', 'authenticated', n || '@social.test'
from unnest(array['ann', 'bob', 'cat', 'new', 'nameless']) as n;
insert into public.profiles (user_id, username, visibility, visibility_chosen_at)
values
  (pg_temp.uid('ann'), 'ann', 'public', now()),
  (pg_temp.uid('bob'), 'bob', 'public', now()),
  (pg_temp.uid('cat'), 'cat', 'private', now()),
  (pg_temp.uid('new'), 'new', 'private', null);

-- AC-14: a block ends follows both ways, and refuses new ones.
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.follow_user(pg_temp.uid('bob'))$$),
  'following',
  'ann follows bob'
);
select is(
  pg_temp.run_as(pg_temp.uid('bob'), $$select public.follow_user(pg_temp.uid('ann'))$$),
  'following',
  'and bob follows ann'
);
select is(
  pg_temp.run_as(pg_temp.uid('cat'), $$select public.follow_user(pg_temp.uid('ann'))$$),
  'following',
  'cat follows ann too'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.follow_user(pg_temp.uid('cat'))$$),
  'requested',
  'and ann has asked cat'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.block_user(pg_temp.uid('bob'))$$),
  '',
  'ann blocks bob'
);
select is(
  (select count(*) from public.user_follows as f where f.user_id in (pg_temp.uid('ann'), pg_temp.uid('bob')) and f.followed_id in (pg_temp.uid('ann'), pg_temp.uid('bob'))),
  0::bigint,
  'both follows are gone'
);
select is(
  (select count(*) from public.user_follows as f where pg_temp.uid('cat') in (f.user_id, f.followed_id)),
  2::bigint,
  'and nobody else is touched'
);
select is(
  pg_temp.run_as(pg_temp.uid('bob'), $$select public.follow_user(pg_temp.uid('ann'))$$),
  'BS005',
  'bob cannot follow ann'
);
select is(
  pg_temp.run_as(pg_temp.uid('bob'), $$select public.follow_user(pg_temp.uid('nobody'))$$),
  'BS005',
  'which is the answer for nobody'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.follow_user(pg_temp.uid('bob'))$$),
  'BS008',
  'ann is told that the block is their own'
);
select is(
  pg_temp.seen(pg_temp.uid('bob'), 'ann'),
  'not found',
  'bob cannot find ann, public or not (AC-6)'
);
select is(
  pg_temp.seen(pg_temp.uid('ann'), 'bob'),
  'blocked_by_you ~ ~/~ ~/~ ~/~/~/~',
  'ann finds bob with the mark'
);
select is(
  pg_temp.seen(pg_temp.uid('cat'), 'ann'),
  'full public 1/0 following/requested 0/0/0/0',
  'everyone else still finds ann'
);

-- AC-15: no blocking back, and no way to tell.
select is(
  pg_temp.run_as(pg_temp.uid('bob'), $$select public.block_user(pg_temp.uid('ann'))$$),
  'BS005',
  'bob cannot block ann back'
);
select is(
  pg_temp.run_as(pg_temp.uid('bob'), $$select public.block_user(pg_temp.uid('nobody'))$$),
  'BS005',
  'which is again the answer for nobody'
);
select is(
  pg_temp.run_as(pg_temp.uid('bob'), $$select coalesce(string_agg(l.username || ' ' || l.list_position, ', ' order by l.list_position), 'empty') from public.my_blocked() as l$$),
  'empty',
  'bob has blocked nobody'
);
select is(
  pg_temp.run_as(pg_temp.uid('bob'), $$select public.unblock_user(pg_temp.uid('ann'))$$),
  '',
  'bob unblocking ann is a success that changes nothing'
);
select is(
  pg_temp.seen(pg_temp.uid('bob'), 'ann'),
  'not found',
  'ann is still hidden'
);

-- AC-16, AC-19: the list is the blocker's own, and a repeat is a success.
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.block_user(pg_temp.uid('bob'))$$),
  '',
  'blocking again is a success'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select coalesce(string_agg(l.username || ' ' || l.list_position, ', ' order by l.list_position), 'empty') from public.my_blocked() as l$$),
  'bob 1',
  'and bob is listed once'
);
select is(
  pg_temp.run_as(pg_temp.uid('cat'), $$select coalesce(string_agg(l.username || ' ' || l.list_position, ', ' order by l.list_position), 'empty') from public.my_blocked() as l$$),
  'empty',
  'nobody else reads the list'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.block_user(pg_temp.uid('cat'))$$),
  '',
  'ann blocks cat, a follower with a waiting request'
);
select is(
  (select count(*) from public.user_follows),
  0::bigint,
  'which ends the follow and the request'
);
update public.user_blocks set created_at = now() - interval '1 hour' where blocked_id = pg_temp.uid('cat');
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select coalesce(string_agg(l.username || ' ' || l.list_position, ', ' order by l.list_position), 'empty') from public.my_blocked() as l$$),
  'bob 1, cat 2',
  'the newest block comes first'
);

-- Two blocks can exist when the second was there first; then both are blockers.
insert into public.user_blocks (user_id, blocked_id) values (pg_temp.uid('bob'), pg_temp.uid('ann'));
select is(
  pg_temp.run_as(pg_temp.uid('bob'), $$select public.block_user(pg_temp.uid('ann'))$$),
  '',
  'an existing block is a success, blocked or not'
);
select is(
  pg_temp.seen(pg_temp.uid('bob'), 'ann'),
  'blocked_by_you ~ ~/~ ~/~ ~/~/~/~',
  'and each sees their own mark'
);
select is(
  pg_temp.run_as(pg_temp.uid('bob'), $$select public.unblock_user(pg_temp.uid('ann'))$$),
  '',
  'bob lifts theirs'
);
select is(
  pg_temp.seen(pg_temp.uid('bob'), 'ann'),
  'not found',
  'and is back to not finding ann'
);

-- AC-14: unblocking restores nothing.
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.unblock_user(pg_temp.uid('bob'))$$),
  '',
  'ann unblocks bob'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.unblock_user(pg_temp.uid('bob'))$$),
  '',
  'twice'
);
select is(
  (select count(*) from public.user_follows as f where f.user_id in (pg_temp.uid('ann'), pg_temp.uid('bob')) and f.followed_id in (pg_temp.uid('ann'), pg_temp.uid('bob'))),
  0::bigint,
  'no follow comes back'
);
select is(
  pg_temp.seen(pg_temp.uid('bob'), 'ann'),
  'full public 0/0 none/none 0/0/0/0',
  'bob finds ann again'
);
select is(
  pg_temp.run_as(pg_temp.uid('bob'), $$select public.follow_user(pg_temp.uid('ann'))$$),
  'following',
  'and can follow again'
);

-- Who can be blocked: someone the caller can find.
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.block_user(pg_temp.uid('ann'))$$),
  'BS005',
  'not yourself'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.block_user(pg_temp.uid('new'))$$),
  'BS005',
  'not a profile whose owner has not chosen'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.block_user(null)$$),
  'BS005',
  'not nobody'
);
select is(
  pg_temp.run_as(pg_temp.uid('nameless'), $$select public.block_user(pg_temp.uid('bob'))$$),
  '',
  'a person with no username can block'
);
select is(
  pg_temp.run_as(pg_temp.uid('nameless'), $$select public.follow_user(pg_temp.uid('bob'))$$),
  'BS007',
  'and is told to finish their own profile before they hear of the block (AC-11)'
);

-- AC-14: a declined request goes too. Left behind, it would read `requested` to
-- its sender after an unblock.
insert into public.user_follows (user_id, followed_id, status)
values
  (pg_temp.uid('bob'), pg_temp.uid('cat'), 'declined'),
  (pg_temp.uid('cat'), pg_temp.uid('bob'), 'declined');
select is(
  pg_temp.run_as(pg_temp.uid('bob'), $$select public.block_user(pg_temp.uid('cat'))$$),
  '',
  'bob blocks cat, each having declined the other'
);
select is(
  (select count(*) from public.user_follows as f where pg_temp.uid('cat') in (f.user_id, f.followed_id)),
  0::bigint,
  'and neither request is left'
);

-- AC-6, AC-14, AC-15: no function at all gives a blocked person an answer that
-- an account that does not exist would not give.
create function pg_temp.answers(p_viewer uuid, p_target uuid) returns text
language sql as $$
  select string_agg(f || ' ' || coalesce(nullif(pg_temp.run_as(p_viewer,
    format('select x::text from public.%I(%L) as x', f, p_target)), ''), 'ok'), ', ' order by f)
  from unnest(array['approve_follow', 'block_user', 'decline_follow', 'follow_user',
                    'profile_games', 'profile_movies', 'profile_shows',
                    'remove_follower', 'unblock_user', 'unfollow_user']) as f
$$;
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.block_user(pg_temp.uid('bob'))$$),
  '',
  'ann, public and followed by bob, blocks bob again'
);
select is(
  pg_temp.answers(pg_temp.uid('bob'), pg_temp.uid('ann')),
  'approve_follow BS005, block_user BS005, decline_follow ok, follow_user BS005, profile_games BS005, profile_movies BS005, profile_shows BS005, remove_follower ok, unblock_user ok, unfollow_user ok',
  'what bob gets from every function that names a person'
);
select is(
  pg_temp.answers(pg_temp.uid('bob'), pg_temp.uid('ann')),
  pg_temp.answers(pg_temp.uid('bob'), pg_temp.uid('nobody')),
  'is word for word what a made up account gives'
);
select is(
  (select count(*) from public.user_blocks as b where b.user_id = pg_temp.uid('ann') and b.blocked_id = pg_temp.uid('bob')),
  1::bigint,
  'and none of it lifted the block'
);
select is(
  pg_temp.run_as(null, $$select count(*) from public.my_blocked()$$),
  '42501',
  'my_blocked refuses a call with no caller'
);

-- Blocking is a safety action, so it does not wait for the caller's own
-- visibility choice, unlike a follow.
select is(
  pg_temp.run_as(pg_temp.uid('new'), $$select public.block_user(pg_temp.uid('bob'))$$),
  '',
  'new, who has not chosen a visibility, can still block bob'
);
select is(
  (select count(*) from public.user_blocks as b where b.user_id = pg_temp.uid('new') and b.blocked_id = pg_temp.uid('bob')),
  1::bigint,
  'and the block is there'
);

select * from finish();
rollback;
