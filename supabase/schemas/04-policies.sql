-- Row level security and table privileges.
--
-- AGENTS.md section 11 makes Postgres, not routing, the security boundary.
-- Every table here holds private user owned data; none of it is public.
--
-- Two independent locks are applied on purpose:
--
--   1. Privileges. `authenticated` is granted exactly the four commands it
--      needs; `anon` and `public` are revoked from explicitly. The revoke is
--      not tidiness: Supabase's default privileges on the `public` schema can
--      already grant these commands to `anon` on a new table, so never writing
--      a grant leaves a live grant that only row level security is masking.
--      With the privilege gone, a moment with RLS disabled for debugging does
--      not hand `anon` the whole table.
--   2. Row level security, enabled *and* forced, with one policy per command.
--      Forced means the rules apply even to the table owner.
--
-- Policy shape, per the `supabase` skill's security checklist:
--   - `to authenticated` alone is authentication without authorization, so
--     every policy also carries the ownership predicate.
--   - `(select auth.uid())` rather than bare `auth.uid()` so the value is
--     computed once per statement instead of once per row.
--   - update carries both `using` and `with check`; without `with check` a
--     person could hand their row to someone else.

alter table public.user_movie_state enable row level security;
alter table public.user_movie_state force row level security;
alter table public.user_show_state enable row level security;
alter table public.user_show_state force row level security;
alter table public.user_episode_state enable row level security;
alter table public.user_episode_state force row level security;
alter table public.profiles enable row level security;
alter table public.profiles force row level security;
alter table public.user_game_state enable row level security;
alter table public.user_game_state force row level security;
alter table public.user_follows enable row level security;
alter table public.user_follows force row level security;
alter table public.user_blocks enable row level security;
alter table public.user_blocks force row level security;
alter table public.user_follow_log enable row level security;
alter table public.user_follow_log force row level security;
alter table public.profile_lookup_log enable row level security;
alter table public.profile_lookup_log force row level security;

revoke all on table public.user_movie_state from anon, public;
revoke all on table public.user_show_state from anon, public;
revoke all on table public.user_episode_state from anon, public;
revoke all on table public.profiles from anon, public;
revoke all on table public.user_game_state from anon, public;

-- `authenticated` is revoked from as well, then granted back only the four
-- commands. The same default privileges that reach `anon` also hand
-- `authenticated` TRUNCATE, MAINTAIN, TRIGGER and REFERENCES, and a bare
-- `grant` adds to those rather than replacing them. TRUNCATE is the dangerous
-- one: it empties a table without consulting row level security at all.
revoke all on table public.user_movie_state from authenticated;
revoke all on table public.user_show_state from authenticated;
revoke all on table public.user_episode_state from authenticated;
revoke all on table public.profiles from authenticated;
revoke all on table public.user_game_state from authenticated;

grant select, insert, update, delete on table public.user_movie_state to authenticated;
grant select, insert, update, delete on table public.user_show_state to authenticated;
grant select, insert, update, delete on table public.user_episode_state to authenticated;
grant select, insert, update, delete on table public.user_game_state to authenticated;

-- No delete on `profiles`, deliberately (prompts/account-username.md at v0.0.105).
-- Deleting the row and inserting it again would restart the weekly lock, so
-- the privilege layer refuses a delete before its policy is ever consulted.
-- The policy below still exists so every table has the same shape, which
-- `140-security-sweep` checks; an account's row goes when the account does,
-- through the cascade.
--
-- Insert and update are granted by column (spec 0042, AC-2), so the database
-- refuses a client that writes `visibility` or `visibility_chosen_at` before
-- any code runs: `set_profile_visibility` is the only way in. A new column that
-- a client should write needs its own grant here. `visibility_prompt_dismissed`
-- is update only (spec 0043, AC-12): a new row starts false, and the owner
-- policy below keeps the write to the caller's own row.
grant select on table public.profiles to authenticated;
grant insert (user_id, username, username_changed_at),
      update (user_id, username, username_changed_at, visibility_prompt_dismissed)
  on table public.profiles to authenticated;

-- The social tables (spec 0042, AC-18). No client role gets a grant: the
-- functions in `05-functions.sql` are the only way in, because a direct read
-- would show a sender that they were declined, and a blocked person that they
-- were blocked. The owner policies below are the second lock, for the day a
-- grant slips in.
revoke all on table public.user_follows from public, anon, authenticated;
revoke all on table public.user_blocks from public, anon, authenticated;
revoke all on table public.user_follow_log from public, anon, authenticated;
revoke all on table public.profile_lookup_log from public, anon, authenticated;

-- user_movie_state

create policy "Users select their own movie state"
  on public.user_movie_state for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users insert their own movie state"
  on public.user_movie_state for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users update their own movie state"
  on public.user_movie_state for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users delete their own movie state"
  on public.user_movie_state for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- user_show_state

create policy "Users select their own show state"
  on public.user_show_state for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users insert their own show state"
  on public.user_show_state for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users update their own show state"
  on public.user_show_state for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users delete their own show state"
  on public.user_show_state for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- user_episode_state

create policy "Users select their own episode state"
  on public.user_episode_state for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users insert their own episode state"
  on public.user_episode_state for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users update their own episode state"
  on public.user_episode_state for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users delete their own episode state"
  on public.user_episode_state for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- profiles

create policy "Users select their own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users insert their own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users delete their own profile"
  on public.profiles for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- user_game_state (spec 0024)

create policy "Users select their own game state"
  on public.user_game_state for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users insert their own game state"
  on public.user_game_state for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users update their own game state"
  on public.user_game_state for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users delete their own game state"
  on public.user_game_state for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- user_follows (spec 0042)

create policy "Users select their own follows"
  on public.user_follows for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users insert their own follows"
  on public.user_follows for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users update their own follows"
  on public.user_follows for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users delete their own follows"
  on public.user_follows for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- user_blocks (spec 0042)

create policy "Users select their own blocks"
  on public.user_blocks for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users insert their own blocks"
  on public.user_blocks for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users update their own blocks"
  on public.user_blocks for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users delete their own blocks"
  on public.user_blocks for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- user_follow_log (spec 0042)

create policy "Users select their own follow log"
  on public.user_follow_log for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users insert their own follow log"
  on public.user_follow_log for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users update their own follow log"
  on public.user_follow_log for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users delete their own follow log"
  on public.user_follow_log for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- profile_lookup_log (spec 0044)

create policy "Users select their own lookup log"
  on public.profile_lookup_log for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users insert their own lookup log"
  on public.profile_lookup_log for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users update their own lookup log"
  on public.profile_lookup_log for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users delete their own lookup log"
  on public.profile_lookup_log for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Every trigger function: Postgres grants EXECUTE to PUBLIC on every new
-- function, so narrow them here too. They return `trigger`, which Postgres
-- refuses to call directly, so this is tidiness rather than a live hole.
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.set_watchlisted_at() from public, anon, authenticated;
revoke all on function public.set_tracked_at() from public, anon, authenticated;
revoke all on function public.guard_username_change() from public, anon, authenticated;
revoke all on function public.set_game_timestamps() from public, anon, authenticated;

-- Caveat worth knowing before you edit this file. The declarative diff engine
-- does not track grants that come from Supabase's default privileges, so the
-- revokes above generate no SQL of their own. Without them written into the
-- migration by hand, `anon` ends up with full read and write on all three
-- tables the moment they are created, and `authenticated` keeps TRUNCATE. The
-- generated migration was corrected by hand for exactly this, and the pgTAP
-- suite asserts the outcome so a future regeneration cannot quietly undo it.
-- Both revokes are written here anyway, so the next person regenerating the
-- migration reads the intent from the declarative source rather than having to
-- rediscover it from the old migration's diff.
