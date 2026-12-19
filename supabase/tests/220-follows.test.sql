-- Spec 0042 AC-9 to AC-13, AC-16 and AC-19: following, requests, the cap and the
-- lists. Two sessions at once cannot be shown from one transaction, so the races
-- are in 250.
--
-- The people are inserted here, not in supabase/seed.sql, which other suites
-- count on as it is. Everything is rolled back.

begin;
select plan(87);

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

-- Both directions between two people at once: what the first is to the second,
-- then the second to the first. `~` is no row.
create function pg_temp.between(p_one text, p_two text) returns text
language sql as $$
  select coalesce((select f.status::text from public.user_follows as f
                   where f.user_id = pg_temp.uid(p_one) and f.followed_id = pg_temp.uid(p_two)), '~')
    || '/' || coalesce((select f.status::text from public.user_follows as f
                        where f.user_id = pg_temp.uid(p_two) and f.followed_id = pg_temp.uid(p_one)), '~')
$$;

insert into auth.users (id, aud, role, email)
select pg_temp.uid(n), 'authenticated', 'authenticated', n || '@social.test'
from unnest(array['private', 'public', 'ann', 'bob', 'cat', 'new', 'nameless']) as n;
insert into public.profiles (user_id, username, visibility, visibility_chosen_at)
values
  (pg_temp.uid('private'), 'private', 'private', now()),
  (pg_temp.uid('public'), 'public', 'public', now()),
  (pg_temp.uid('ann'), 'ann', 'private', now()),
  (pg_temp.uid('bob'), 'bob', 'private', now()),
  (pg_temp.uid('cat'), 'cat', 'private', now()),
  (pg_temp.uid('new'), 'new', 'private', null);

-- AC-9: the database decides the status, and a repeat returns what exists.
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.follow_user(pg_temp.uid('public'))$$),
  'following',
  'following a public profile works at once'
);
select is(
  (select f.status::text || ' ' || (f.approved_at is not null)::text from public.user_follows as f where f.user_id = pg_temp.uid('ann') and f.followed_id = pg_temp.uid('public')),
  'approved true',
  'and the row is approved with its time'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.follow_user(pg_temp.uid('private'))$$),
  'requested',
  'a private profile gets a request'
);
select is(
  (select f.status::text || ' ' || (f.approved_at is not null)::text from public.user_follows as f where f.user_id = pg_temp.uid('ann') and f.followed_id = pg_temp.uid('private')),
  'pending false',
  'which waits, with no approval time'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.follow_user(pg_temp.uid('public'))$$),
  'following',
  'following again answers the same'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.follow_user(pg_temp.uid('private'))$$),
  'requested',
  'asking again answers the same'
);
select is(
  (select count(*) from public.user_follow_log as l where l.user_id = pg_temp.uid('ann')),
  2::bigint,
  'and a repeat is not counted toward the cap (AC-12)'
);
select is(
  (select pronargs::int from pg_proc where oid = 'public.follow_user(uuid)'::regprocedure),
  1,
  'there is no argument to send a status in'
);

-- AC-11: a person who cannot be seen cannot follow.
select is(
  pg_temp.run_as(pg_temp.uid('nameless'), $$select public.follow_user(pg_temp.uid('public'))$$),
  'BS007',
  'with no username'
);
select is(
  pg_temp.run_as(pg_temp.uid('new'), $$select public.follow_user(pg_temp.uid('public'))$$),
  'BS007',
  'with no visibility choice'
);
select is(
  pg_temp.run_as(pg_temp.uid('new'), $$select public.follow_user(pg_temp.uid('nobody'))$$),
  'BS007',
  'and that is checked before the target'
);

-- Not found is one answer (BS005).
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.follow_user(pg_temp.uid('nobody'))$$),
  'BS005',
  'an account that does not exist'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.follow_user(pg_temp.uid('new'))$$),
  'BS005',
  'a profile whose owner has not chosen'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.follow_user(pg_temp.uid('nameless'))$$),
  'BS005',
  'an account with no username'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.follow_user(pg_temp.uid('ann'))$$),
  'BS005',
  'yourself'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.follow_user(null)$$),
  'BS005',
  'nobody at all'
);

-- AC-10: a silent decline. The sender reads the same list before and after.
select is(
  pg_temp.run_as(pg_temp.uid('private'), $$select coalesce(string_agg(l.username || ' ' || l.list_position, ', ' order by l.list_position), 'empty') from public.my_follow_requests() as l$$),
  'ann 1',
  'the request reaches its owner'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select coalesce(string_agg(l.username || ' ' || l.list_position, ', ' order by l.list_position), 'empty') from public.my_sent_requests() as l$$),
  'private 1',
  'and the sender lists it'
);
select is(
  pg_temp.run_as(pg_temp.uid('private'), $$select public.decline_follow(pg_temp.uid('ann'))$$),
  '',
  'the owner declines'
);
select is(
  (select f.status::text || ' ' || (f.approved_at is not null)::text from public.user_follows as f where f.user_id = pg_temp.uid('ann') and f.followed_id = pg_temp.uid('private')),
  'declined false',
  'the row is kept as declined'
);
select is(
  pg_temp.run_as(pg_temp.uid('private'), $$select coalesce(string_agg(l.username || ' ' || l.list_position, ', ' order by l.list_position), 'empty') from public.my_follow_requests() as l$$),
  'empty',
  'the owner no longer sees it'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select coalesce(string_agg(l.username || ' ' || l.list_position, ', ' order by l.list_position), 'empty') from public.my_sent_requests() as l$$),
  'private 1',
  'the sender still lists it'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.follow_user(pg_temp.uid('private'))$$),
  'requested',
  'and asking again still reads requested'
);
select is(
  (select f.status::text || ' ' || (f.approved_at is not null)::text from public.user_follows as f where f.user_id = pg_temp.uid('ann') and f.followed_id = pg_temp.uid('private')),
  'declined false',
  'without waking the request up'
);
select is(
  pg_temp.run_as(pg_temp.uid('private'), $$select public.decline_follow(pg_temp.uid('ann'))$$),
  '',
  'declining again is a success'
);
select is(
  pg_temp.run_as(pg_temp.uid('private'), $$select public.approve_follow(pg_temp.uid('ann'))$$),
  'BS005',
  'a declined request cannot be approved'
);
select is(
  pg_temp.run_as(pg_temp.uid('private'), $$select public.remove_follower(pg_temp.uid('ann'))$$),
  '',
  'removing a follower leaves a declined request alone'
);
select is(
  (select f.status::text || ' ' || (f.approved_at is not null)::text from public.user_follows as f where f.user_id = pg_temp.uid('ann') and f.followed_id = pg_temp.uid('private')),
  'declined false',
  'so the sender cannot notice'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.unfollow_user(pg_temp.uid('private'))$$),
  '',
  'the sender cancels'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select coalesce(string_agg(l.username || ' ' || l.list_position, ', ' order by l.list_position), 'empty') from public.my_sent_requests() as l$$),
  'empty',
  'which empties their list'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.follow_user(pg_temp.uid('private'))$$),
  'requested',
  'and can ask again'
);
select is(
  pg_temp.run_as(pg_temp.uid('private'), $$select coalesce(string_agg(l.username || ' ' || l.list_position, ', ' order by l.list_position), 'empty') from public.my_follow_requests() as l$$),
  'ann 1',
  'which reaches the owner as a new request'
);

-- AC-13: approve and remove, each safe to repeat (AC-19).
select is(
  pg_temp.run_as(pg_temp.uid('cat'), $$select public.approve_follow(pg_temp.uid('ann'))$$),
  'BS005',
  'a third person cannot approve it'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.approve_follow(pg_temp.uid('private'))$$),
  'BS005',
  'nor can the sender'
);
select is(
  pg_temp.run_as(pg_temp.uid('cat'), $$select public.decline_follow(pg_temp.uid('ann'))$$),
  '',
  'a third person declining changes nothing'
);
select is(
  pg_temp.run_as(pg_temp.uid('cat'), $$select public.remove_follower(pg_temp.uid('ann'))$$),
  '',
  'nor does their removing'
);
select is(
  pg_temp.run_as(pg_temp.uid('private'), $$select public.remove_follower(pg_temp.uid('ann'))$$),
  '',
  'removing a follower leaves a waiting request alone'
);
select is(
  (select f.status::text || ' ' || (f.approved_at is not null)::text from public.user_follows as f where f.user_id = pg_temp.uid('ann') and f.followed_id = pg_temp.uid('private')),
  'pending false',
  'the request still waits'
);
select is(
  pg_temp.run_as(pg_temp.uid('private'), $$select public.approve_follow(pg_temp.uid('ann'))$$),
  '',
  'its owner approves it'
);
select is(
  (select f.status::text || ' ' || (f.approved_at is not null)::text from public.user_follows as f where f.user_id = pg_temp.uid('ann') and f.followed_id = pg_temp.uid('private')),
  'approved true',
  'and it is approved with its time'
);
select is(
  pg_temp.run_as(pg_temp.uid('private'), $$select public.approve_follow(pg_temp.uid('ann'))$$),
  '',
  'approving again is a success'
);
select is(
  pg_temp.run_as(pg_temp.uid('private'), $$select public.decline_follow(pg_temp.uid('ann'))$$),
  'BS005',
  'an approved follower cannot be declined'
);
select is(
  pg_temp.run_as(pg_temp.uid('cat'), $$select public.remove_follower(pg_temp.uid('ann'))$$),
  '',
  'a third person cannot remove a follower'
);
select is(
  (select f.status::text || ' ' || (f.approved_at is not null)::text from public.user_follows as f where f.user_id = pg_temp.uid('ann') and f.followed_id = pg_temp.uid('private')),
  'approved true',
  'who is still there'
);
select is(
  pg_temp.run_as(pg_temp.uid('private'), $$select public.remove_follower(pg_temp.uid('ann'))$$),
  '',
  'their own follower they can'
);
select is(
  (select count(*) from public.user_follows as f where f.user_id = pg_temp.uid('ann') and f.followed_id = pg_temp.uid('private')),
  0::bigint,
  'and the row is gone'
);
select is(
  pg_temp.run_as(pg_temp.uid('private'), $$select public.remove_follower(pg_temp.uid('ann'))$$),
  '',
  'removing again is a success'
);
select is(
  pg_temp.run_as(pg_temp.uid('private'), $$select public.approve_follow(pg_temp.uid('ann'))$$),
  'BS005',
  'nothing is left to approve'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.unfollow_user(pg_temp.uid('public'))$$),
  '',
  'unfollowing works'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.unfollow_user(pg_temp.uid('public'))$$),
  '',
  'twice too'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.unfollow_user(pg_temp.uid('nobody'))$$),
  '',
  'and on nobody'
);

-- AC-10: cancelling a request that still waits takes it from the owner too.
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.follow_user(pg_temp.uid('private'))$$),
  'requested',
  'ann asks once more'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.unfollow_user(pg_temp.uid('private'))$$),
  '',
  'and cancels while it waits'
);
select is(
  pg_temp.run_as(pg_temp.uid('private'), $$select coalesce(string_agg(l.username || ' ' || l.list_position, ', ' order by l.list_position), 'empty') from public.my_follow_requests() as l$$),
  'empty',
  'so the owner has nothing to answer'
);

-- Following is one way. With a row in each direction, every action touches the
-- one it names and leaves the other alone (AC-13).
insert into public.user_follows (user_id, followed_id, status)
values
  (pg_temp.uid('ann'), pg_temp.uid('cat'), 'pending'),
  (pg_temp.uid('cat'), pg_temp.uid('ann'), 'pending');
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.decline_follow(pg_temp.uid('cat'))$$),
  '',
  'ann declines cat, after asking cat too'
);
select is(pg_temp.between('ann', 'cat'), 'pending/declined', 'and ann''s own request still waits');
select is(
  pg_temp.run_as(pg_temp.uid('cat'), $$select public.approve_follow(pg_temp.uid('ann'))$$),
  '',
  'cat approves ann'
);
select is(pg_temp.between('ann', 'cat'), 'approved/declined', 'which does not approve cat in return');
update public.user_follows set status = 'approved', approved_at = now()
where user_id = pg_temp.uid('cat') and followed_id = pg_temp.uid('ann');
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.unfollow_user(pg_temp.uid('cat'))$$),
  '',
  'two people who follow each other: ann unfollows cat'
);
select is(pg_temp.between('ann', 'cat'), '~/approved', 'and cat still follows ann');
insert into public.user_follows (user_id, followed_id, status, approved_at)
values (pg_temp.uid('ann'), pg_temp.uid('cat'), 'approved', now() - interval '1 day');
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.remove_follower(pg_temp.uid('cat'))$$),
  '',
  'ann removes cat as a follower'
);
select is(pg_temp.between('ann', 'cat'), 'approved/~', 'and still follows cat');

-- AC-19: a repeat keeps the time of the first, and so the place in both lists.
select is(
  pg_temp.run_as(pg_temp.uid('cat'), $$select public.approve_follow(pg_temp.uid('ann'))$$),
  '',
  'cat approves ann again, a day later'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select public.follow_user(pg_temp.uid('cat'))$$),
  'following',
  'and ann follows cat again'
);
select is(
  (select f.approved_at from public.user_follows as f where f.user_id = pg_temp.uid('ann') and f.followed_id = pg_temp.uid('cat')),
  now() - interval '1 day',
  'neither moves the follow to the top'
);

-- AC-12: 100 in any rolling 24 hours. `now()` stands still here, so the log is
-- filled by hand.
delete from public.user_follow_log;
insert into public.user_follow_log (user_id, created_at)
select pg_temp.uid('bob'), now() - interval '23 hours' from generate_series(1, 99);
select is(
  pg_temp.run_as(pg_temp.uid('bob'), $$select public.follow_user(pg_temp.uid('public'))$$),
  'following',
  'the 100th follow goes through'
);
select is(
  pg_temp.run_as(pg_temp.uid('bob'), $$select public.follow_user(pg_temp.uid('private'))$$),
  'BS006',
  'the 101st is refused, to a private profile too'
);
select is(
  (select count(*) from public.user_follows as f where f.user_id = pg_temp.uid('bob')),
  1::bigint,
  'and writes no follow'
);
select is(
  (select count(*) from public.user_follow_log as l where l.user_id = pg_temp.uid('bob')),
  100::bigint,
  'nor a log entry'
);
select is(
  pg_temp.run_as(pg_temp.uid('bob'), $$select public.follow_user(pg_temp.uid('public'))$$),
  'following',
  'at the cap, a follow that exists still answers'
);
select is(
  pg_temp.run_as(pg_temp.uid('bob'), $$select public.unfollow_user(pg_temp.uid('public'))$$),
  '',
  'unfollowing at the cap works'
);
select is(
  pg_temp.run_as(pg_temp.uid('bob'), $$select public.follow_user(pg_temp.uid('public'))$$),
  'BS006',
  'and does not give a place back'
);
select is(
  pg_temp.run_as(pg_temp.uid('cat'), $$select public.follow_user(pg_temp.uid('public'))$$),
  'following',
  'one person at the cap does not stop another'
);
update public.user_follow_log set created_at = now() - interval '24 hours'
where id = (select min(id) from public.user_follow_log where user_id = pg_temp.uid('bob'));
select is(
  pg_temp.run_as(pg_temp.uid('bob'), $$select public.follow_user(pg_temp.uid('public'))$$),
  'following',
  'once one entry is 24 hours old there is a place'
);
select is(
  (select count(*) from public.user_follow_log as l where l.user_id = pg_temp.uid('bob')),
  100::bigint,
  'and the old entry is gone'
);

-- AC-16: the lists, newest first, then by account. Times are set by hand.
delete from public.user_follows;
insert into public.user_follows (user_id, followed_id, status, approved_at, created_at)
values
  (pg_temp.uid('ann'), pg_temp.uid('private'), 'approved', now() - interval '3 hours', now() - interval '1 hour'),
  (pg_temp.uid('bob'), pg_temp.uid('private'), 'approved', now() - interval '2 hours', now() - interval '9 hours'),
  (pg_temp.uid('cat'), pg_temp.uid('private'), 'pending', null, now() - interval '5 hours'),
  (pg_temp.uid('public'), pg_temp.uid('private'), 'pending', null, now() - interval '4 hours'),
  (pg_temp.uid('private'), pg_temp.uid('ann'), 'approved', now() - interval '8 hours', now()),
  (pg_temp.uid('private'), pg_temp.uid('public'), 'approved', now() - interval '7 hours', now()),
  (pg_temp.uid('private'), pg_temp.uid('bob'), 'declined', null, now() - interval '2 hours'),
  (pg_temp.uid('private'), pg_temp.uid('cat'), 'pending', null, now() - interval '3 hours');
select is(
  pg_temp.run_as(pg_temp.uid('private'), $$select coalesce(string_agg(l.username || ' ' || l.list_position, ', ' order by l.list_position), 'empty') from public.my_followers() as l$$),
  'bob 1, ann 2',
  'followers, by when they were approved'
);
select is(
  pg_temp.run_as(pg_temp.uid('private'), $$select coalesce(string_agg(l.username || ' ' || l.list_position, ', ' order by l.list_position), 'empty') from public.my_following() as l$$),
  'public 1, ann 2',
  'following, the same'
);
select is(
  pg_temp.run_as(pg_temp.uid('private'), $$select coalesce(string_agg(l.username || ' ' || l.list_position, ', ' order by l.list_position), 'empty') from public.my_follow_requests() as l$$),
  'public 1, cat 2',
  'requests, by when they were sent'
);
select is(
  pg_temp.run_as(pg_temp.uid('private'), $$select coalesce(string_agg(l.username || ' ' || l.list_position, ', ' order by l.list_position), 'empty') from public.my_sent_requests() as l$$),
  'bob 1, cat 2',
  'sent requests, the declined one among them'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select coalesce(string_agg(l.username || ' ' || l.list_position, ', ' order by l.list_position), 'empty') from public.my_followers() as l$$),
  'private 1',
  'another person reads their own'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select coalesce(string_agg(l.username || ' ' || l.list_position, ', ' order by l.list_position), 'empty') from public.my_follow_requests() as l$$),
  'empty',
  'and nothing of anyone else'
);
update public.user_follows set approved_at = now() where status = 'approved';
select is(
  pg_temp.run_as(pg_temp.uid('private'), $$select string_agg(l.user_id::text, ',' order by l.list_position) from public.my_followers() as l$$),
  (select string_agg(i::text, ',' order by i) from unnest(array[pg_temp.uid('ann'), pg_temp.uid('bob')]) as i),
  'a tie is settled by the account'
);
select is(
  pg_temp.run_as(null, $$select count(*) from public.my_followers()$$),
  '42501',
  'my_followers refuses a call with no caller'
);
select is(
  pg_temp.run_as(null, $$select count(*) from public.my_following()$$),
  '42501',
  'my_following refuses a call with no caller'
);
select is(
  pg_temp.run_as(null, $$select count(*) from public.my_follow_requests()$$),
  '42501',
  'my_follow_requests refuses a call with no caller'
);
select is(
  pg_temp.run_as(null, $$select count(*) from public.my_sent_requests()$$),
  '42501',
  'my_sent_requests refuses a call with no caller'
);

-- Every action refuses a call with no caller too.
select is(
  (select string_agg(distinct pg_temp.run_as(null, format('select public.%I(%L)', f, pg_temp.uid('ann'))), ',')
   from unnest(array['follow_user', 'unfollow_user', 'approve_follow', 'decline_follow',
                     'remove_follower', 'block_user', 'unblock_user']) as f),
  '42501',
  'no action runs without a caller'
);

select * from finish();
rollback;
