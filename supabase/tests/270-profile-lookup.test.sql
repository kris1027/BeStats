-- Spec 0044 AC-14, AC-16 and AC-20: `find_profile` is the one way a client
-- reads a profile, and it stops at 300 lookups per caller in any rolling hour.
-- Who sees what is `get_profile`'s, proven through it in 210 and 230.
--
-- The people are inserted here, not in supabase/seed.sql, which other suites
-- count on as it is. Everything is rolled back.

begin;
select plan(18);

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

create function pg_temp.log_of(p_name text) returns bigint language sql
as $$ select count(*) from public.profile_lookup_log as l where l.user_id = pg_temp.uid(p_name) $$;

insert into auth.users (id, aud, role, email)
select pg_temp.uid(n), 'authenticated', 'authenticated', n || '@social.test'
from unnest(array['ann', 'bob', 'Open']) as n;
insert into public.profiles (user_id, username, visibility, visibility_chosen_at)
values
  (pg_temp.uid('ann'), 'ann', 'private', now()),
  (pg_temp.uid('bob'), 'bob', 'private', now()),
  (pg_temp.uid('Open'), 'Open', 'public', now());

-- The answer is `get_profile`'s, and every lookup leaves one bare row.
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select concat_ws(' ', f.username, f.access, f.visibility) from public.find_profile('oPEN') as f$$),
  'Open full public',
  'an exact name in any case finds the profile'
);
select is(pg_temp.log_of('ann'), 1::bigint, 'and counts as one lookup');
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select count(*) from public.find_profile('nobody')$$),
  '0',
  'a name nobody has finds nothing'
);
select is(pg_temp.log_of('ann'), 2::bigint, 'and counts too, or a sweep would be free');
select is(
  pg_temp.run_as(null, $$select count(*) from public.find_profile('Open')$$),
  '42501',
  'a token with no user is refused'
);
select is(
  (select count(*) from public.profile_lookup_log),
  2::bigint,
  'and leaves no row'
);

-- 300 in any rolling hour. `now()` stands still here, so the log is filled by
-- hand.
delete from public.profile_lookup_log;
insert into public.profile_lookup_log (user_id, created_at)
select pg_temp.uid('ann'), now() - interval '59 minutes' from generate_series(1, 299);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select f.username from public.find_profile('Open') as f$$),
  'Open',
  'the 300th lookup goes through'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select f.username from public.find_profile('Open') as f$$),
  'BS009',
  'the 301st is refused'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select f.username from public.find_profile('nobody') as f$$),
  'BS009',
  'with the same answer for a name nobody has'
);
select is(pg_temp.log_of('ann'), 300::bigint, 'and a refusal writes nothing');
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select m.username from public.my_profile() as m$$),
  'ann',
  'the caller still reads their own card at the cap'
);
select is(
  pg_temp.run_as(pg_temp.uid('bob'), $$select f.username from public.find_profile('Open') as f$$),
  'Open',
  'one person at the cap does not stop another'
);

-- The window rolls: a row exactly an hour old is out, and is deleted.
update public.profile_lookup_log set created_at = now() - interval '1 hour'
where id in (select l.id from public.profile_lookup_log as l where l.user_id = pg_temp.uid('ann') order by l.id limit 3);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$select f.username from public.find_profile('Open') as f$$),
  'Open',
  'once a row is an hour old there is a place'
);
select is(pg_temp.log_of('ann'), 298::bigint, 'and the three old rows are gone, with one new row in');
select is(pg_temp.log_of('bob'), 1::bigint, 'nobody else''s rows were touched');

-- The way around the cap is closed, and so is the log.
select is(
  pg_temp.run_as(pg_temp.uid('bob'), $$select count(*) from public.get_profile('Open')$$),
  '42501',
  'a client cannot run get_profile'
);
select is(
  pg_temp.run_as(pg_temp.uid('ann'), $$delete from public.profile_lookup_log$$),
  '42501',
  'nor clear the log'
);

delete from auth.users where id = pg_temp.uid('ann');
select is(pg_temp.log_of('ann'), 0::bigint, 'deleting the account deletes its rows');

select * from finish();
rollback;
