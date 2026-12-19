# Profile visibility, follow and block model (scope S1, spec 0042)

## Goal

The whole database layer of Social, with no route and no screen: who may see a profile, who follows whom, and who is blocked, all decided by Postgres. The design is [spec 0042](../docs/specs/0042-profile-visibility-follow-block/index.md) and this plan does not repeat or change it. Done when AC-1 to AC-20 hold on the local stack and the migration is ready to push.

## Inspected code

- `supabase/schemas/02-tables.sql` to `06-views.sql`: `profiles` with its table wide grant, `guard_username_change`, the owner policies, `user_tracked_shows` (`security_invoker`), `username_available` and `delete_own_account` (the pattern for a definer function: empty `search_path`, owner `postgres`, explicit revoke and grant, `42501` with no caller).
- `supabase/tests/`: 010 (pins the only enum), 020, 030, 140 (names each definer function), 170 (reads the table wide insert and update), 200, and `supabase/seed.sql` (two users, no profile).
- `apps/server/lib/auth/commands/username.ts`: the only production code that touches `profiles`. It reads two columns and writes `user_id` and `username` only, so the narrower column grant does not affect it.
- `apps/server/lib/tracking/library-lists.ts` and `game-library.ts`: the owner's page orders that the positions repeat.
- `docs/deploy.md` section 2: push a migration before merging it.

## Skills used

`develop`, `supabase`, `supabase-postgres-best-practices`. The Supabase changelog has no breaking change that touches plain SQL functions on Postgres 17 here; "Tables not exposed automatically" fits, since the new tables are meant to be closed.

## Decisions and assumptions

1. Everything load bearing comes from spec 0042. Nothing there was found missing.
2. All 17 public functions are `plpgsql`, because each must raise `42501` when there is no caller. Each repeats that check in its own body, as `delete_own_account` does, so every one can be reviewed alone.
3. The migration is written by hand from `schemas/` (the CLI diff reads neither those files nor grants), as one file created with `supabase migration new`.
4. Work happens on `feat/profile-visibility-follow-block`, in small conventional commits. The spec and scope edits already in your working tree go in the first commit. The schema and migration are one commit, since half of either would not build.
5. Not part of this approval: pushing the migration to production, opening the pull request, and the version bump. Each is asked separately.

## Expected files

- Schema: `supabase/schemas/02-tables.sql`, `03-triggers.sql`, `04-policies.sql`, `05-functions.sql`, and `supabase/migrations/<timestamp>_profile_visibility_follow_block.sql`.
- New tests: `210-profile-visibility`, `220-follows`, `230-blocks`, `240-profile-library` (`.test.sql`). Extended: 010, 020, 030, 140, 170, 200.
- `packages/core/src/supabase/database.types.ts`, generated.
- Docs: `AGENTS.md` sections 1, 7, 8 and 11, `supabase/AGENTS.md`, the scope row and boxes in `docs/scope/social.md`, the spec's status line.

## Requirements

Build in the order of the spec's build plan: visibility and the profile read, follows, blocks, library reads, the five lists, tests, race check, types and docs.

## Security considerations

- 17 definer functions bypass RLS, so each takes the caller from `auth.uid()` only, checks `profile_access` (or touches only the caller's own rows), and returns only the columns the spec lists.
- The three new tables have forced RLS and owner policies, and no client grant at all.
- `authenticated` loses insert and update on the two visibility columns.
- 140 names each definer function by exact signature, so an unplanned one still fails.
- `anon` can execute none of the new functions.

## Acceptance criteria

AC-1 to AC-20 in spec 0042.

## Automated checks

`pnpm exec supabase db reset`, `pnpm test:db`, `pnpm db:types:check`, `pnpm exec supabase db advisors`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, and the seven race cases in two sessions each. `db reset` wipes the local database only.

## Manual test steps

The steps are in [verify.md](../docs/specs/0042-profile-visibility-follow-block/verify.md): direct API calls as two users, and the races. There is nothing to see in the app; the one check there is that choosing and changing a username still works.
