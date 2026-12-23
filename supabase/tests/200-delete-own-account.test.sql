-- Spec 0033, child 0036 (Account deletion; AC-12): `delete_own_account()`, a
-- `postgres` owned security definer function, deletes only the caller's row
-- from auth.users, and the cascade removes every row of theirs in the five
-- user tables and none of anyone else's. `anon` cannot execute it, and it
-- takes no argument, so no caller can name another account. Follows and blocks
-- go in both directions, and the follow log with them (spec 0042, AC-17).
--
-- Everything runs inside a transaction that is rolled back.

begin;
select plan(15);

-- User A and user B come from supabase/seed.sql. A profile row for A is added
-- here so all five tables hold something of A's to cascade.
insert into public.profiles (user_id, username)
values ('11111111-1111-1111-1111-111111111111', 'proof_user_a')
on conflict (user_id) do nothing;

-- Every direction a follow and a block can name user A in, beside one of each
-- between user B and a third person that must survive.
insert into auth.users (id, aud, role, email)
values ('33333333-3333-3333-3333-333333333333', 'authenticated', 'authenticated', 'user-c@example.test');
insert into public.user_follows (user_id, followed_id, status)
values
  ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'pending'),
  ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'declined'),
  ('22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333', 'pending');
insert into public.user_blocks (user_id, blocked_id)
values
  ('11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333'),
  ('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111'),
  ('33333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222');
insert into public.user_follow_log (user_id)
values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
insert into public.profile_lookup_log (user_id)
values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');

select is(
  (select pg_get_userbyid(proowner) from pg_proc
   where oid = 'public.delete_own_account()'::regprocedure),
  'postgres',
  'delete_own_account() is owned by postgres'
);

select is(
  (select pronargs::int from pg_proc
   where oid = 'public.delete_own_account()'::regprocedure),
  0,
  'it takes no argument, so its effect is fixed to the caller'
);

select ok(
  has_function_privilege('authenticated', 'public.delete_own_account()', 'execute')
  and not has_function_privilege('anon', 'public.delete_own_account()', 'execute'),
  'authenticated may execute it and anon may not'
);

select ok(
  (select count(*) from public.user_movie_state
   where user_id = '22222222-2222-2222-2222-222222222222') > 0,
  'user B has rows before user A deletes their account'
);

set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
set local role authenticated;

select lives_ok(
  'select public.delete_own_account()',
  'an authenticated user can run the security definer delete on themselves'
);

reset role;

select is(
  (select count(*) from auth.users
   where id = '11111111-1111-1111-1111-111111111111'),
  0::bigint,
  'user A is gone from auth.users'
);

select is(
  (select
     (select count(*) from public.user_movie_state
      where user_id = '11111111-1111-1111-1111-111111111111')
   + (select count(*) from public.user_show_state
      where user_id = '11111111-1111-1111-1111-111111111111')
   + (select count(*) from public.user_episode_state
      where user_id = '11111111-1111-1111-1111-111111111111')
   + (select count(*) from public.profiles
      where user_id = '11111111-1111-1111-1111-111111111111')
   + (select count(*) from public.user_game_state
      where user_id = '11111111-1111-1111-1111-111111111111')),
  0::bigint,
  'the cascade removed every row of user A in all five tables'
);

select is(
  (select count(*) from auth.users
   where id = '22222222-2222-2222-2222-222222222222'),
  1::bigint,
  'user B still exists'
);

select ok(
  (select count(*) from public.user_movie_state
   where user_id = '22222222-2222-2222-2222-222222222222') > 0
  and (select count(*) from public.user_episode_state
   where user_id = '22222222-2222-2222-2222-222222222222') > 0,
  'user B keeps their rows'
);

select results_eq(
  $$select user_id, followed_id from public.user_follows$$,
  $$values ('22222222-2222-2222-2222-222222222222'::uuid, '33333333-3333-3333-3333-333333333333'::uuid)$$,
  'user A''s follows are gone in both directions, and only theirs'
);
select results_eq(
  $$select user_id, blocked_id from public.user_blocks$$,
  $$values ('33333333-3333-3333-3333-333333333333'::uuid, '22222222-2222-2222-2222-222222222222'::uuid)$$,
  'so are their blocks, whoever made them'
);
select results_eq(
  $$select user_id from public.user_follow_log$$,
  $$values ('22222222-2222-2222-2222-222222222222'::uuid)$$,
  'and their follow log'
);
select results_eq(
  $$select user_id from public.profile_lookup_log$$,
  $$values ('22222222-2222-2222-2222-222222222222'::uuid)$$,
  'and their lookup log (spec 0044)'
);

-- anon has no execute grant, so the call fails before the body runs.
set local request.jwt.claims = '{"role":"anon"}';
set local role anon;

select throws_ok(
  'select public.delete_own_account()',
  '42501',
  null,
  'anon cannot execute it'
);

reset role;

-- An authenticated caller with no subject is refused by the body itself.
set local request.jwt.claims = '{"role":"authenticated"}';
set local role authenticated;

select throws_ok(
  'select public.delete_own_account()',
  '42501',
  'not signed in',
  'a caller with no user id deletes nothing'
);

reset role;

select * from finish();
rollback;
