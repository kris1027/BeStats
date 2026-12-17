# Minor findings from the S1 review (spec 0042)

## Goal

Settle the four minor findings in [the review](../docs/reviews/2026-12-17-feat-profile-visibility-follow-block.md) on this branch, before its pull request. One needs SQL, two need written rules, one needs nothing.

## Inspected code

- `supabase/schemas/05-functions.sql`: `delete_own_account` deletes the `auth.users` row first, and the cascade reaches `profiles` after. `follow_user` locks `profiles` first, and its foreign key check reads `auth.users` after. That is the deadlock, reproduced locally.
- `supabase/tests/250-social-races.test.sql`: the two session helper (`pg_temp.race`) and `lock_order`, which already prove the seven actions.
- `supabase/config.toml:18` (`max_rows = 1000`) and `apps/server/lib/tracking/library-lists.ts:437`, the paging pattern in use.
- Spec 0042 `index.md`: the lock rule, the line that accepts the deletion deadlock, the accepted limits and the S4 follow ups.

## Skills used

`check`, `supabase`, `supabase-postgres-best-practices`.

## Decisions and assumptions

1. **Deadlock: fix it.** `delete_own_account` first locks the caller's own `profiles` row, in a statement of its own, then deletes as today. A follow and a deletion then wait for each other in one order. A follow that waited finds no profile and answers `BS005`. This replaces the spec line that accepts the overlap.
2. The applied migration is not edited. The change is a new migration with `create or replace`, which keeps the signature, owner and grants.
3. What stays accepted: two people who follow each other and delete their accounts at the same instant can still collide, and so can a deletion made from the Supabase dashboard, which does not call this function. The cancelled call fails visibly and can be repeated.
4. **1000 row cut: write the rule, no SQL.** No route calls these reads yet. The rule goes where S4 and S5 will read it: page every `profile_*` and `my_*` read with a fixed order and `.range()`.
5. **Season summary: keep the fields.** `classifyShow` needs `furthest_episode`. The spec's accepted limits name what it can reveal, and S4 keeps the raw summary on the server and sends the app only the page and the rating.
6. **Going public hints at a decline: no change.** The spec already accepts it.
7. Out of scope: the three nits, and the uncommitted test and doc changes already in the working tree.

## Expected files

- `supabase/schemas/05-functions.sql` and `supabase/migrations/<timestamp>_delete_account_lock_order.sql`
- `supabase/tests/250-social-races.test.sql`
- `docs/specs/0042-profile-visibility-follow-block/index.md`, `supabase/AGENTS.md`
- `docs/reviews/2026-12-17-feat-profile-visibility-follow-block.md`: how each finding was settled

## Requirements

- The lock is the same statement the other actions use, for the caller's row only. An account with no profile still deletes.
- New race cases: a deletion sent while a follow is open, a follow sent while a deletion is open, and the lock order itself (while another session holds the profile row, the deletion waits and its `auth.users` row is still free). The last one must fail on the old function.
- `supabase/AGENTS.md` no longer says pgTAP cannot cover the races, since 250 does.

## Security considerations

`delete_own_account` stays `security definer` with an empty `search_path`, no argument, `auth.uid()` as its only subject and the same grants. It reads and returns nothing new.

## Acceptance criteria

- The reproduced interleaving no longer raises `40P01`.
- AC-17 (the cascade) and AC-19 still hold.
- The spec and `supabase/AGENTS.md` state the paging rule, the season summary limit and the new lock rule.

## Automated checks

`pnpm exec supabase db reset` (local only), `pnpm test:db`, `pnpm db:types:check`, `pnpm exec supabase db advisors`, `pnpm typecheck`, `pnpm lint`, `pnpm test`.

## Manual test steps

1. Sign in on the local stack with a throwaway account that has a username, delete it in the app, and check you are signed out and cannot sign in again.
2. Repeat with an account that never chose a username.

## Asked separately

Committing, pushing the migration to production (it must land before the merge), the pull request and the version bump.
