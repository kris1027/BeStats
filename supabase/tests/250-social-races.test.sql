-- Spec 0042 AC-19, with AC-3, AC-9, AC-12, AC-14, AC-15 and AC-17: two people acting at
-- the same moment never leave a follow across a block, a wrong status or a 101st
-- follow.
--
-- One transaction cannot race itself, so dblink opens two real sessions. The
-- first acts and holds its transaction open, the second acts and must wait for
-- it, and then both commit. "Must wait" is read from `pg_blocking_pids`, never
-- from a sleep, so a slow machine changes nothing.
--
-- Unlike every other suite this one COMMITS: two sessions cannot see each
-- other's uncommitted people. Its three accounts are deleted at the end, and at
-- the start too in case an earlier run was killed. The password is the local
-- stack's fixed one, so no remote database can be reached this way.

begin;
create extension if not exists dblink with schema extensions;
select plan(29);

-- Fixed ids by name, as in 210 to 240, under names of this suite's own.
create function pg_temp.uid(p_name text) returns uuid language sql immutable
as $$ select md5('bestats-race-' || p_name)::uuid $$;

-- The timeout turns a lock that is never released into a failure, not a hang.
select extensions.dblink_connect(s, format(
  'host=%s port=%s dbname=%s user=postgres password=postgres options=''-c statement_timeout=10s''',
  host(inet_server_addr()), inet_server_port(), current_database()))
from unnest(array['setup', 'first', 'second']) as s;

-- The same helper the other suites use, living in each racing session: one
-- statement as a signed in user, giving its first value or its SQLSTATE.
select extensions.dblink_exec(s, $remote$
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
  $$
$remote$)
from unnest(array['first', 'second']) as s;

create function pg_temp.remove_people() returns text language sql as $$
  select extensions.dblink_exec('setup', format(
    'delete from auth.users where id in (%L, %L, %L)',
    pg_temp.uid('ann'), pg_temp.uid('bob'), pg_temp.uid('cat')))
$$;

-- Commits a clean start: no follow, block or log entry, ann and cat public, and
-- bob as given. `p_more` adds what one race needs.
create function pg_temp.given(p_bob text, p_more text default null) returns void
language plpgsql as $$
begin
  perform pg_temp.remove_people();
  perform extensions.dblink_exec('setup', format($q$
    insert into auth.users (id, aud, role, email)
    values (%1$L, 'authenticated', 'authenticated', 'race-ann@social.test'),
           (%2$L, 'authenticated', 'authenticated', 'race-bob@social.test'),
           (%3$L, 'authenticated', 'authenticated', 'race-cat@social.test');
    insert into public.profiles (user_id, username, visibility, visibility_chosen_at)
    values (%1$L, 'race_ann', 'public', now()),
           (%2$L, 'race_bob', %4$L, now()),
           (%3$L, 'race_cat', 'public', now())
  $q$, pg_temp.uid('ann'), pg_temp.uid('bob'), pg_temp.uid('cat'), p_bob));
  if p_more is not null then
    perform extensions.dblink_exec('setup', p_more);
  end if;
end;
$$;

-- Runs the race and says how it went: the first answer, whether the second
-- waited, and the second answer. `ok` is a void function that returned.
create function pg_temp.race(p_one text, p_one_does text, p_two text, p_two_does text)
returns text language plpgsql as $$
declare
  v_call constant text := 'select pg_temp.run_as(%L, %L)';
  v_first_pid int;
  v_second_pid int;
  v_first text;
  v_second text;
  v_waited boolean := false;
begin
  select pid into v_first_pid from extensions.dblink('first', 'select pg_backend_pid()') as t(pid int);
  select pid into v_second_pid from extensions.dblink('second', 'select pg_backend_pid()') as t(pid int);

  perform extensions.dblink_exec('first', 'begin');
  perform extensions.dblink_exec('second', 'begin');
  select r into v_first
  from extensions.dblink('first', format(v_call, pg_temp.uid(p_one), p_one_does)) as t(r text);

  perform extensions.dblink_send_query('second', format(v_call, pg_temp.uid(p_two), p_two_does));
  -- Ends as soon as the second is held by the first, or has answered without.
  loop
    v_waited := v_first_pid = any(pg_blocking_pids(v_second_pid));
    exit when v_waited or extensions.dblink_is_busy('second') = 0;
    perform pg_sleep(0.005);
  end loop;

  perform extensions.dblink_exec('first', 'commit');
  select r into v_second from extensions.dblink_get_result('second') as t(r text);
  -- dblink hands over an empty result before the connection is free again.
  perform * from extensions.dblink_get_result('second') as t(r text);
  perform extensions.dblink_exec('second', 'commit');

  return concat_ws(', ', coalesce(nullif(v_first, ''), 'ok'),
    case when v_waited then 'waited' else 'DID NOT WAIT' end,
    coalesce(nullif(v_second, ''), 'ok'));
end;
$$;

create function pg_temp.call(p_function text, p_name text) returns text language sql as $$
  select format('select public.%I(%L)', p_function, pg_temp.uid(p_name))
$$;

-- Every follow left between the three, as `follower>followed status`.
create function pg_temp.follows() returns text language sql as $$
  select coalesce(string_agg(one.n || '>' || two.n || ' ' || f.status::text, ', ' order by one.n, two.n), 'none')
  from public.user_follows as f
  join unnest(array['ann', 'bob', 'cat']) as one(n) on f.user_id = pg_temp.uid(one.n)
  join unnest(array['ann', 'bob', 'cat']) as two(n) on f.followed_id = pg_temp.uid(two.n)
$$;

-- A follow against a change of visibility (AC-3, AC-9).
select pg_temp.given('public');
select is(
  pg_temp.race('bob', $$select public.set_profile_visibility('private')$$, 'ann', pg_temp.call('follow_user', 'bob')),
  'ok, waited, requested',
  'a follow sent while bob goes private becomes a request'
);
select is(pg_temp.follows(), 'ann>bob pending', 'which waits for an answer');

select pg_temp.given('public');
select is(
  pg_temp.race('ann', pg_temp.call('follow_user', 'bob'), 'bob', $$select public.set_profile_visibility('private')$$),
  'following, waited, ok',
  'a follow that came first is a follow'
);
select is(pg_temp.follows(), 'ann>bob approved', 'and going private keeps it');

select pg_temp.given('private');
select is(
  pg_temp.race('ann', pg_temp.call('follow_user', 'bob'), 'bob', $$select public.set_profile_visibility('public')$$),
  'requested, waited, ok',
  'a request sent while bob goes public'
);
select is(pg_temp.follows(), 'ann>bob approved', 'is approved with the others, never left waiting on a public profile');

-- A follow against a block (AC-14).
select pg_temp.given('public');
select is(
  pg_temp.race('bob', pg_temp.call('block_user', 'ann'), 'ann', pg_temp.call('follow_user', 'bob')),
  'ok, waited, BS005',
  'a follow sent while bob blocks is not found'
);
select is(pg_temp.follows(), 'none', 'and leaves nothing across the block');

select pg_temp.given('public');
select is(
  pg_temp.race('ann', pg_temp.call('follow_user', 'bob'), 'bob', pg_temp.call('block_user', 'ann')),
  'following, waited, ok',
  'a follow that came first is seen by the block'
);
select is(pg_temp.follows(), 'none', 'which deletes it');

select pg_temp.given('private', format(
  $$insert into public.user_follows (user_id, followed_id, status) values (%L, %L, 'pending')$$,
  pg_temp.uid('ann'), pg_temp.uid('bob')));
select is(
  pg_temp.race('bob', pg_temp.call('approve_follow', 'ann'), 'bob', pg_temp.call('block_user', 'ann')),
  'ok, waited, ok',
  'bob approves on one device and blocks on another'
);
select is(pg_temp.follows(), 'none', 'and the block wins');

-- Two people blocking each other: the first one in is the only one (AC-15).
select pg_temp.given('public');
select is(
  pg_temp.race('ann', pg_temp.call('block_user', 'bob'), 'bob', pg_temp.call('block_user', 'ann')),
  'ok, waited, BS005',
  'a block sent while the other person blocks is not found'
);
select is(
  (select count(*) from public.user_blocks as b where b.user_id in (pg_temp.uid('ann'), pg_temp.uid('bob'))),
  1::bigint,
  'so one block exists'
);

-- The answer to a request against its sender, and against another answer (AC-13).
select pg_temp.given('private', format(
  $$insert into public.user_follows (user_id, followed_id, status) values (%L, %L, 'pending')$$,
  pg_temp.uid('ann'), pg_temp.uid('bob')));
select is(
  pg_temp.race('ann', pg_temp.call('unfollow_user', 'bob'), 'bob', pg_temp.call('approve_follow', 'ann')),
  'ok, waited, BS005',
  'a request cancelled while bob approves has nothing to approve'
);
select is(pg_temp.follows(), 'none', 'and ann does not end up a follower');

select pg_temp.given('private', format(
  $$insert into public.user_follows (user_id, followed_id, status) values (%L, %L, 'pending')$$,
  pg_temp.uid('ann'), pg_temp.uid('bob')));
select is(
  pg_temp.race('bob', pg_temp.call('decline_follow', 'ann'), 'bob', pg_temp.call('approve_follow', 'ann')),
  'ok, waited, BS005',
  'a request declined on one device cannot be approved on another'
);
select is(pg_temp.follows(), 'ann>bob declined', 'and it stays declined');

-- The last place under the cap (AC-12).
select pg_temp.given('public', format(
  $$insert into public.user_follow_log (user_id, created_at)
    select %L, now() - interval '1 hour' from generate_series(1, 99)$$, pg_temp.uid('ann')));
select is(
  pg_temp.race('ann', pg_temp.call('follow_user', 'bob'), 'ann', pg_temp.call('follow_user', 'cat')),
  'following, waited, BS006',
  'two follows at 99 cannot both take the last place'
);
select is(
  pg_temp.follows() || ', log ' || (select count(*) from public.user_follow_log as l where l.user_id = pg_temp.uid('ann')),
  'ann>bob approved, log 100',
  'and the refused one writes nothing'
);

-- Two follows of each other want the same two rows.
select pg_temp.given('public');
select is(
  pg_temp.race('ann', pg_temp.call('follow_user', 'bob'), 'bob', pg_temp.call('follow_user', 'ann')),
  'following, waited, following',
  'two people can follow each other at once'
);
select is(pg_temp.follows(), 'ann>bob approved, bob>ann approved', 'and both follows stand');

-- What keeps two actions from deadlocking: each takes the lower account's row
-- first, whoever calls. While the first session holds that row, the second must
-- wait for it and hold nothing yet, so the higher row is still free to lock. This
-- also proves that every one of the seven locks at all, whatever it then finds.
create function pg_temp.lock_order(p_function text, p_caller text, p_target text)
returns text language plpgsql as $$
declare
  v_lock constant text := 'select count(*) from (select 1 from public.profiles where user_id = %L for no key update %s) as l';
  v_low uuid := least(pg_temp.uid(p_caller), pg_temp.uid(p_target));
  v_high uuid := greatest(pg_temp.uid(p_caller), pg_temp.uid(p_target));
  v_first_pid int;
  v_second_pid int;
  v_waited boolean := false;
  v_free bigint;
begin
  select pid into v_first_pid from extensions.dblink('first', 'select pg_backend_pid()') as t(pid int);
  select pid into v_second_pid from extensions.dblink('second', 'select pg_backend_pid()') as t(pid int);
  perform extensions.dblink_exec('first', 'begin');
  perform extensions.dblink_exec('second', 'begin');
  perform * from extensions.dblink('first', format(v_lock, v_low, '')) as t(n bigint);

  perform extensions.dblink_send_query('second',
    format('select pg_temp.run_as(%L, %L)', pg_temp.uid(p_caller), pg_temp.call(p_function, p_target)));
  loop
    v_waited := v_first_pid = any(pg_blocking_pids(v_second_pid));
    exit when v_waited or extensions.dblink_is_busy('second') = 0;
    perform pg_sleep(0.005);
  end loop;
  select n into v_free from extensions.dblink('first', format(v_lock, v_high, 'skip locked')) as t(n bigint);

  perform extensions.dblink_exec('first', 'rollback');
  perform * from extensions.dblink_get_result('second') as t(r text);
  perform * from extensions.dblink_get_result('second') as t(r text);
  perform extensions.dblink_exec('second', 'rollback');
  return case when not v_waited then 'did not lock'
              when v_free = 0 then 'locked the higher row first'
              else 'lower row first' end;
end;
$$;
select pg_temp.given('public');
select is_empty(
  $$select f || ' by ann: ' || pg_temp.lock_order(f, 'ann', 'bob')
    from unnest(array['follow_user', 'unfollow_user', 'approve_follow', 'decline_follow',
                      'remove_follower', 'block_user', 'unblock_user']) as f
    where pg_temp.lock_order(f, 'ann', 'bob') <> 'lower row first'$$,
  'each of the seven actions locks the lower account first'
);
select is_empty(
  $$select f || ' by bob: ' || pg_temp.lock_order(f, 'bob', 'ann')
    from unnest(array['follow_user', 'unfollow_user', 'approve_follow', 'decline_follow',
                      'remove_follower', 'block_user', 'unblock_user']) as f
    where pg_temp.lock_order(f, 'bob', 'ann') <> 'lower row first'$$,
  'and the same one when the other person calls'
);

-- A follow against the deletion of the account it names (AC-17, AC-19).
select pg_temp.given('public');
select is(
  pg_temp.race('ann', pg_temp.call('follow_user', 'bob'), 'bob', 'select public.delete_own_account()'),
  'following, waited, ok',
  'bob deletes the account while ann follows it'
);
select is(pg_temp.follows(), 'none', 'and the follow goes with the account');

select pg_temp.given('public');
select is(
  pg_temp.race('bob', 'select public.delete_own_account()', 'ann', pg_temp.call('follow_user', 'bob')),
  'ok, waited, BS005',
  'a follow sent while bob deletes the account is not found'
);

-- Why those two cannot deadlock: a follow locks the profile and then, through
-- its foreign key, the `auth.users` row. A deletion that waits for the profile
-- must not hold the `auth.users` row yet, or each would wait for the other.
create function pg_temp.delete_lock_order(p_name text) returns text language plpgsql as $$
declare
  v_first_pid int;
  v_second_pid int;
  v_waited boolean := false;
  v_free bigint;
begin
  select pid into v_first_pid from extensions.dblink('first', 'select pg_backend_pid()') as t(pid int);
  select pid into v_second_pid from extensions.dblink('second', 'select pg_backend_pid()') as t(pid int);
  perform extensions.dblink_exec('first', 'begin');
  perform extensions.dblink_exec('second', 'begin');
  perform * from extensions.dblink('first', format(
    'select 1 from public.profiles where user_id = %L for no key update', pg_temp.uid(p_name))) as t(n int);

  perform extensions.dblink_send_query('second',
    format('select pg_temp.run_as(%L, %L)', pg_temp.uid(p_name), 'select public.delete_own_account()'));
  loop
    v_waited := v_first_pid = any(pg_blocking_pids(v_second_pid));
    exit when v_waited or extensions.dblink_is_busy('second') = 0;
    perform pg_sleep(0.005);
  end loop;
  select n into v_free from extensions.dblink('first', format(
    'select count(*) from (select 1 from auth.users where id = %L for key share skip locked) as l',
    pg_temp.uid(p_name))) as t(n bigint);

  perform extensions.dblink_exec('first', 'rollback');
  perform * from extensions.dblink_get_result('second') as t(r text);
  perform * from extensions.dblink_get_result('second') as t(r text);
  perform extensions.dblink_exec('second', 'rollback');
  return case when not v_waited then 'did not lock'
              when v_free = 0 then 'locked the account first'
              else 'profile first' end;
end;
$$;
select pg_temp.given('public');
select is(pg_temp.delete_lock_order('bob'), 'profile first', 'deleting an account locks its profile first');

-- Nothing committed here may outlive the suite: leftover rows fail others.
select pg_temp.remove_people();
select is(
  (select count(*) from auth.users as u where u.id in (pg_temp.uid('ann'), pg_temp.uid('bob'), pg_temp.uid('cat'))),
  0::bigint,
  'the three accounts are gone, and the cascade took their rows'
);
select extensions.dblink_disconnect(s) from unnest(array['setup', 'first', 'second']) as s;

select * from finish();
rollback;
