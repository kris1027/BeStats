-- Scope feature 19 (release acceptance items 3, 4 and 15, in git history): the whole
-- `public` schema, swept from the catalog.
--
-- 020 to 160 each prove the objects their own spec created, by name. That is
-- the right shape for behaviour and the wrong one for a boundary: a table, view
-- or function a later migration adds is exactly the one no named list
-- mentions, and Supabase's default privileges hand `anon` every new object in
-- `public` unless a migration takes it back. So this file names nothing. Every
-- assertion is a query for offenders, and `is_empty` prints any it finds.
--
-- Objects that belong to an extension are not ours to police and are left out
-- through `pg_depend`.

begin;
select plan(19);

-- The sweep must see something, or every empty result below is vacuous.
select ok(
  (select count(*) from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r') >= 3,
  'the sweep sees the user tables, so an empty offender list means something'
);
select ok(
  (select count(*) from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.prorettype <> 'trigger'::regtype) >= 10,
  'the sweep sees the callable functions too'
);

-- Tables: row level security enabled and forced (AGENTS.md section 11). Forced
-- matters because without it the policies skip the table owner.
select is_empty(
  $$select c.relname::text from pg_class c
    where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r', 'p')
      and not (c.relrowsecurity and c.relforcerowsecurity)$$,
  'every table in public has row level security enabled and forced'
);

-- A table with RLS on but no policy for a command silently refuses that
-- command; one with a policy that is not tied to auth.uid() leaks. Both are
-- caught by asking for the four commands, each predicated on the owner.
select is_empty(
  $$select c.relname::text || ' ' || w.command
    from pg_class c
    cross join unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE']) as w(command)
    where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r', 'p')
      and not exists (
        select 1 from pg_policies p
        where p.schemaname = 'public'
          and p.tablename = c.relname
          and p.cmd = w.command
          and p.roles::text[] = array['authenticated']
          and coalesce(p.qual, '') || coalesce(p.with_check, '') like '%auth.uid()%'
      )$$,
  'every table has an owner policy for each of the four commands, for authenticated only'
);

-- Policies are OR'd, so one aimed at anon or PUBLIC widens access no matter
-- how tight the others are.
select is_empty(
  $$select tablename::text || ' ' || policyname::text from pg_policies
    where schemaname = 'public'
      and roles::text[] <> array['authenticated']$$,
  'no policy in public is granted to anyone but authenticated'
);

-- Ownership is a real foreign key, so a deleted account takes its rows with it
-- and no row can name a user who does not exist.
select is_empty(
  $$select c.relname::text from pg_class c
    where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r', 'p')
      and not exists (
        select 1 from pg_constraint k
        join pg_attribute a
          on a.attrelid = k.conrelid and a.attnum = any(k.conkey)
        where k.conrelid = c.oid
          and k.contype = 'f'
          and k.confrelid = 'auth.users'::regclass
          and k.confdeltype = 'c'
          and a.attname = 'user_id'
      )$$,
  'every table carries a user_id that references auth.users and cascades on delete'
);

-- Views: a view runs as its owner unless told otherwise, and the owner is the
-- one role RLS would not apply to without `force`. security_invoker makes the
-- reader's own policies apply.
select is_empty(
  $$select c.relname::text from pg_class c
    where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('v', 'm')
      and not coalesce('security_invoker=true' = any(c.reloptions), false)$$,
  'every view in public runs with the reader''s rights'
);

-- The privilege layer under RLS. anon is a signed out visitor and owns no
-- data, so it must hold nothing on any table or view, whatever RLS says.
select is_empty(
  $$select c.relname::text || ' ' || priv
    from pg_class c
    cross join unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE',
                            'TRUNCATE', 'REFERENCES', 'TRIGGER']) as priv
    where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r', 'p', 'v', 'm')
      and has_table_privilege('anon', c.oid, priv)$$,
  'anon holds no privilege on any table or view in public'
);

-- TRUNCATE skips row level security entirely, so authenticated must never
-- hold it, nor anything beyond the four commands the app uses.
select is_empty(
  $$select c.relname::text || ' ' || priv
    from pg_class c
    cross join unnest(array['TRUNCATE', 'REFERENCES', 'TRIGGER']) as priv
    where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r', 'p', 'v', 'm')
      and has_table_privilege('authenticated', c.oid, priv)$$,
  'authenticated holds no truncate, references or trigger privilege in public'
);

-- Functions: security definer runs as the owner and would step around the
-- caller's policies. Every function here is security invoker by design, with
-- named exceptions: `username_available(text)`, which the signed out sign up
-- form asks before an account exists (prompts/account-username.md at v0.0.105),
-- `delete_own_account()`, which takes no argument and deletes only the caller's
-- auth row (spec 0033, child 0036), the 17 functions of spec 0042, which are
-- the only way to the social tables and each check the caller in their body
-- (proven in 210 to 240), `my_profile()` of spec 0045, which takes no
-- argument and answers the caller's own row (proven in 260), and
-- `find_profile(text)` of spec 0044, the capped way to `get_profile`, which no
-- client may run itself (proven in 270). Each is excluded by its exact signature, so any other
-- definer function still fails; only `username_available` is excluded from the
-- anon check below.
create temp table social_functions (signature regprocedure) on commit drop;
insert into social_functions
values
    ('public.my_profile()'),
    ('public.find_profile(text)'),
    ('public.profile_movies(uuid)'),
    ('public.profile_shows(uuid)'),
    ('public.profile_games(uuid)'),
    ('public.my_followers()'),
    ('public.my_following()'),
    ('public.my_follow_requests()'),
    ('public.my_sent_requests()'),
    ('public.my_blocked()'),
    ('public.set_profile_visibility(public.profile_visibility)'),
    ('public.follow_user(uuid)'),
    ('public.unfollow_user(uuid)'),
    ('public.approve_follow(uuid)'),
    ('public.decline_follow(uuid)'),
    ('public.remove_follower(uuid)'),
    ('public.block_user(uuid)'),
    ('public.unblock_user(uuid)');

select is_empty(
  $$select p.oid::regprocedure::text from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.prosecdef
      and p.oid <> 'public.username_available(text)'::regprocedure
      and p.oid <> 'public.delete_own_account()'::regprocedure
      and p.oid <> 'public.get_profile(text)'::regprocedure
      and p.oid not in (select s.signature from social_functions s)
      and not exists (
        select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e'
      )$$,
  'no function in public is security definer, beyond the named ones'
);

-- The exception can only ever answer yes or no. Widening its return type
-- would turn it into a way for anyone to read the table.
select is(
  (select p.prorettype::regtype::text from pg_proc p
   where p.oid = 'public.username_available(text)'::regprocedure),
  'boolean',
  'username_available returns a boolean and nothing else'
);

-- The deletion exception returns nothing, so it can never become a way to
-- read another account's data either.
select is(
  (select p.prorettype::regtype::text from pg_proc p
   where p.oid = 'public.delete_own_account()'::regprocedure),
  'void',
  'delete_own_account() returns nothing'
);

-- An unpinned search_path lets a caller shadow a table or operator the
-- function names.
select is_empty(
  $$select p.oid::regprocedure::text from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and not exists (
        select 1 from unnest(coalesce(p.proconfig, '{}')) as setting
        where setting like 'search_path=%'
      )
      and not exists (
        select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e'
      )$$,
  'every function in public pins its search_path'
);

-- Every function a client can call over the API is refused to anon at the
-- privilege layer. Trigger functions are left to the next assertion.
select is_empty(
  $$select p.oid::regprocedure::text from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.prorettype <> 'trigger'::regtype
      and has_function_privilege('anon', p.oid, 'execute')
      and p.oid <> 'public.username_available(text)'::regprocedure
      and not exists (
        select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e'
      )$$,
  'anon can execute no callable function in public'
);

-- Trigger functions too: Postgres refuses a direct call anyway, but every
-- one is narrowed in `04-policies.sql`, so none is left for anon to reach.
select is_empty(
  $$select p.oid::regprocedure::text from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.prorettype = 'trigger'::regtype
      and has_function_privilege('anon', p.oid, 'execute')
      and not exists (
        select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e'
      )$$,
  'anon can execute no trigger function in public'
);

-- The social functions (spec 0042, AC-18). An exception above is safe only while
-- the function really is what the spec describes: run by its definer, owned by
-- postgres, and open to authenticated alone.
select is_empty(
  $$select s.signature::text
    from social_functions s join pg_proc p on p.oid = s.signature
    where not p.prosecdef
      or pg_get_userbyid(p.proowner) <> 'postgres'
      or p.proconfig is distinct from array['search_path=""']
      or not has_function_privilege('authenticated', p.oid, 'execute')
      or has_function_privilege('anon', p.oid, 'execute')$$,
  'each social function is a postgres owned definer that only authenticated can run'
);

-- AC-7: none of them gives back a time, a date, an email or a follow status, in
-- a column or as its whole result. The columns come from `proallargtypes`,
-- because `prorettype` says only `record` for a function that returns a table.
select is_empty(
  $$select s.signature::text || ' ' || coalesce(r.name, 'result') || ' ' || r.type::regtype::text
    from social_functions s
    join pg_proc p on p.oid = s.signature
    cross join lateral (
      select p.proargnames[i] as name, p.proallargtypes[i] as type
      from generate_subscripts(p.proallargtypes, 1) as i
      where p.proargmodes[i] in ('o', 'b', 't')
      union all
      select null, p.prorettype
    ) as r
    where r.type in ('timestamptz'::regtype, 'timestamp'::regtype, 'date'::regtype,
                     'time'::regtype, 'timetz'::regtype, 'interval'::regtype,
                     'public.follow_status'::regtype)
      or r.name ~ '(_at|email|date)$'$$,
  'no social function returns a time, a date, an email or a follow status'
);
select ok(
  (select count(*) from social_functions s join pg_proc p on p.oid = s.signature
   where 't' = any(p.proargmodes)) = 10,
  'ten of them return a table, so the check above reads real columns'
);

-- `get_profile` is a definer too, but reachable only from inside the two above.
-- Its return columns are theirs, so the check above covers them.
select ok(
  not has_function_privilege('anon', 'public.get_profile(text)', 'execute')
  and not has_function_privilege('authenticated', 'public.get_profile(text)', 'execute'),
  'no client role can run get_profile, which would step around the lookup cap'
);

select * from finish();
rollback;
