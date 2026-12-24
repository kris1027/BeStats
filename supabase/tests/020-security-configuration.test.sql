-- Spec 0001 AC-2 and AC-4, the configuration half of the security boundary,
-- spec 0024 AC-9 for `user_game_state`, which carries the same lock, and
-- spec 0026 AC-13 for the game functions that write it. Spec 0042 AC-2 and AC-18
-- close the file: the social tables no client may touch, and the columns of
-- `profiles` a client may write. Their policies are swept in 140.
--
-- These assert the shape of the lock rather than trying the door. The
-- behavioural half is in 030. Both are needed: `supabase db advisors` checks
-- that row level security is enabled but not that it is forced, and it says
-- nothing about the privilege layer underneath, so these assertions are the
-- only place the full requirement is actually proven.

begin;
select plan(20);

-- Row level security enabled AND forced. Forced is the half nothing else
-- checks: without it the rules do not apply to the table owner.
select is(
  (
    select count(*)
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname in ('user_movie_state', 'user_show_state', 'user_episode_state', 'user_game_state')
      and c.relrowsecurity
  ),
  4::bigint,
  'row level security is enabled on all four tables'
);
select is(
  (
    select count(*)
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname in ('user_movie_state', 'user_show_state', 'user_episode_state', 'user_game_state')
      and c.relforcerowsecurity
  ),
  4::bigint,
  'row level security is forced on all four tables, so it applies to the owner too'
);

-- Exactly four policies per table, one per command, no more and no fewer. An
-- extra policy is as much a finding as a missing one: policies are OR'd, so a
-- fifth could widen access without touching the four below.
select is(
  (
    select count(*) from pg_policies
    where schemaname = 'public'
      and tablename in ('user_movie_state', 'user_show_state', 'user_episode_state', 'user_game_state')
  ),
  16::bigint,
  'sixteen policies exist in total, four per table'
);
select is(
  (
    select count(distinct (tablename, cmd)) from pg_policies
    where schemaname = 'public'
      and tablename in ('user_movie_state', 'user_show_state', 'user_episode_state', 'user_game_state')
  ),
  16::bigint,
  'each table carries one policy per command, with no command covered twice'
);

-- Every policy targets `authenticated` and nothing else. `to public` would
-- hand the policy to anon as well.
select is(
  (
    select count(*) from pg_policies
    where schemaname = 'public'
      and tablename in ('user_movie_state', 'user_show_state', 'user_episode_state', 'user_game_state')
      and roles::text[] = array['authenticated']
  ),
  16::bigint,
  'every policy targets the authenticated role only'
);

-- `to authenticated` alone is authentication without authorization. Every
-- policy must also carry the ownership predicate.
select is(
  (
    select count(*) from pg_policies
    where schemaname = 'public'
      and tablename in ('user_movie_state', 'user_show_state', 'user_episode_state', 'user_game_state')
      and coalesce(qual, '') || coalesce(with_check, '') like '%auth.uid()%'
      and coalesce(qual, '') || coalesce(with_check, '') like '%user_id%'
  ),
  16::bigint,
  'every policy predicates on auth.uid() against user_id'
);

-- The subselect form, so auth.uid() is evaluated once per statement rather
-- than once per row.
select is(
  (
    select count(*) from pg_policies
    where schemaname = 'public'
      and tablename in ('user_movie_state', 'user_show_state', 'user_episode_state', 'user_game_state')
      and coalesce(qual, '') || coalesce(with_check, '') like '%SELECT auth.uid()%'
  ),
  16::bigint,
  'every policy wraps auth.uid() in a subselect so it runs once per statement'
);

-- Without `with check` on update, a person could hand a row to someone else.
-- This is the configuration half of AC-5.
select is(
  (
    select count(*) from pg_policies
    where schemaname = 'public'
      and tablename in ('user_movie_state', 'user_show_state', 'user_episode_state', 'user_game_state')
      and cmd = 'UPDATE'
      and qual is not null
      and with_check is not null
  ),
  4::bigint,
  'every update policy carries both a using and a with check clause'
);

-- AC-4's second half. The `anon` refusal must not depend on row level security
-- staying enabled, so the privilege itself must be absent. This is the
-- assertion that catches Supabase default privileges quietly regranting anon
-- on a newly created table.
select is(
  (
    select count(*)
    from information_schema.table_privileges
    where table_schema = 'public'
      and table_name in ('user_movie_state', 'user_show_state', 'user_episode_state', 'user_game_state')
      and grantee in ('anon', 'PUBLIC')
  ),
  0::bigint,
  'anon and public hold no privilege at all on any of the four tables'
);
select is(
  (
    select count(*)
    from unnest(array['user_movie_state', 'user_show_state', 'user_episode_state', 'user_game_state']) as t(tbl),
         unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) as p(priv)
    where has_table_privilege('anon', ('public.' || t.tbl)::regclass, p.priv)
  ),
  0::bigint,
  'anon can exercise none of select, insert, update, delete or truncate'
);

-- Least privilege the other way: authenticated gets exactly the four commands
-- the application needs. TRUNCATE in particular bypasses row level security
-- entirely, so it must not be here.
select is(
  (
    select count(*)
    from information_schema.table_privileges
    where table_schema = 'public'
      and table_name in ('user_movie_state', 'user_show_state', 'user_episode_state', 'user_game_state')
      and grantee = 'authenticated'
      and privilege_type not in ('SELECT', 'INSERT', 'UPDATE', 'DELETE')
  ),
  0::bigint,
  'authenticated holds nothing beyond select, insert, update and delete'
);
select is(
  (
    select count(distinct (table_name, privilege_type))
    from information_schema.table_privileges
    where table_schema = 'public'
      and table_name in ('user_movie_state', 'user_show_state', 'user_episode_state', 'user_game_state')
      and grantee = 'authenticated'
      and privilege_type in ('SELECT', 'INSERT', 'UPDATE', 'DELETE')
  ),
  16::bigint,
  'authenticated holds all four of select, insert, update and delete on every table'
);

-- The game writes (spec 0026, AC-13): execute is revoked from `public` and
-- `anon` and granted back to `authenticated` only. The declarative diff does
-- not track function privileges, so only the migration's own lines hold this.
select is(
  (
    select count(*) from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in ('set_game_status', 'rate_game', 'remove_game',
                        'restore_game_status', 'restore_removed_game')
      and (has_function_privilege('anon', p.oid, 'execute')
           or exists (
             select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
             where a.grantee = 0))
  ),
  0::bigint,
  'anon and public may execute none of the five game functions'
);
select is(
  (
    select count(*) from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in ('set_game_status', 'rate_game', 'remove_game',
                        'restore_game_status', 'restore_removed_game')
      and has_function_privilege('authenticated', p.oid, 'execute')
  ),
  5::bigint,
  'authenticated may execute all five game functions'
);

-- The caller's own counts (spec 0045, AC-11): signed in users only.
select is(
  (
    select array_agg(r.role order by r.role)
    from unnest(array['anon', 'authenticated']) as r(role)
    where has_function_privilege(r.role, 'public.my_profile()', 'execute')
  ),
  array['authenticated'],
  'of the client roles only authenticated may execute my_profile()'
);
select is(
  (
    select array_agg(r.role order by r.role)
    from unnest(array['anon', 'authenticated']) as r(role)
    where has_function_privilege(r.role, 'public.find_profile(text)', 'execute')
  ),
  array['authenticated'],
  'nor anyone but authenticated find_profile(text) (spec 0044)'
);

-- The social tables (spec 0042, AC-18): no client role holds anything, on the
-- table or on any one column.
select is_empty(
  $$select r || ' ' || t || ' ' || p
    from unnest(array['anon', 'authenticated']) as r
    cross join unnest(array['user_follows', 'user_blocks', 'user_follow_log', 'profile_lookup_log']) as t
    cross join unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE',
                            'REFERENCES', 'TRIGGER', 'MAINTAIN']) as p
    where has_table_privilege(r, ('public.' || t)::regclass, p)$$,
  'no client role holds any privilege on the four social tables'
);
select is_empty(
  $$select r || ' ' || t || ' ' || p
    from unnest(array['anon', 'authenticated']) as r
    cross join unnest(array['user_follows', 'user_blocks', 'user_follow_log', 'profile_lookup_log']) as t
    cross join unnest(array['SELECT', 'INSERT', 'UPDATE', 'REFERENCES']) as p
    where has_any_column_privilege(r, ('public.' || t)::regclass, p)$$,
  'nor on any column of them'
);

-- `profiles` is written by column, so a column added later is closed until a
-- migration opens it (spec 0042, AC-2). Spec 0043 opened the sheet's Not now
-- flag, for update only (170 checks the insert side).
select is(
  (
    select array_agg(a.attname::text order by a.attname) from pg_attribute a
    where a.attrelid = 'public.profiles'::regclass and a.attnum > 0 and not a.attisdropped
      and (has_column_privilege('authenticated', a.attrelid, a.attnum, 'INSERT')
           or has_column_privilege('authenticated', a.attrelid, a.attnum, 'UPDATE'))
  ),
  array['user_id', 'username', 'username_changed_at', 'visibility_prompt_dismissed'],
  'authenticated may write the username columns and the prompt flag of profiles and no other'
);

-- The helpers decide who sees what, who is asking and what is locked, so no
-- role but their owner may call them, `service_role` included: each runs only
-- inside a social function, with its rights (spec 0042).
select is_empty(
  $$select h.signature::text || ' ' || r.role
    from (values
      ('public.require_caller()'::regprocedure),
      ('public.lock_profile_pair(uuid, uuid)'::regprocedure),
      ('public.profile_access(uuid, uuid)'::regprocedure),
      ('public.require_library_access(uuid)'::regprocedure),
      ('public.sender_follow_state(public.follow_status)'::regprocedure)
    ) as h(signature)
    join pg_proc p on p.oid = h.signature
    cross join unnest(array['anon', 'authenticated', 'service_role', 'definer']) as r(role)
    where (r.role = 'definer' and p.prosecdef)
       or (r.role <> 'definer' and has_function_privilege(r.role, p.oid, 'execute'))$$,
  'the social helpers are security invoker and no API role can run them'
);

select * from finish();
rollback;
