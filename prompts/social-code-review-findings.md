# Code review findings on S1 (spec 0042)

## Goal

Settle every finding of the two axis code review of `feat/profile-visibility-follow-block` (Standards and Spec, 2026-12-19) on this branch, then run `/sync`, commit, push and update the body of PR #145.

## Inspected code

- `supabase/schemas/05-functions.sql:990-1769`: `profile_access` returns `text`. The 17 social functions each repeat the `auth.uid() is null` guard. Seven repeat the pair lock statement. Three library reads repeat `not in ('self', 'full')`. `follow_user` maps a status to `following` or `requested` twice, and `get_profile.my_follow` does it a third time.
- `supabase/migrations/20261217114615_profile_visibility_follow_block.sql` and `20261217124545_delete_account_lock_order.sql`: both already in production, so neither is edited.
- `supabase/tests/020-security-configuration.test.sql:238` (profile_access grants), `140-security-sweep.test.sql`, suites 210 to 250 (they read `g.access` and the `following` and `requested` words).
- `packages/core/src/supabase/database.types.ts` and its test (`access`, `my_follow`, `their_follow` are `string` today; the enum list is asserted exactly).
- `docs/specs/0042-profile-visibility-follow-block/index.md` (access values, Locks rule, step 8 on rolled back suites, accepted limits), root `AGENTS.md` section 7, `supabase/AGENTS.md` Social, the S1 review in `docs/reviews/`.

## Skills used

`mattpocock-skills:code-review` (the findings), `supabase`, `supabase-postgres-best-practices`, `sync`.

## Decisions (answered in the question panel)

1. **Smells: helpers and enums.**
   - `public.require_caller()` returns the caller's `uuid` or raises `42501`. Every social function takes `v_caller` from it.
   - `public.lock_profile_pair(p_one uuid, p_two uuid)` holds the one lock statement. The seven actions call it with `perform`, a statement of its own, so the rule "lock first, in its own statement" still holds and now lives in one place.
   - `public.require_library_access(p_owner uuid)` returns nothing and raises `BS005` unless access is `self` or `full`. The three `profile_*` reads call it.
   - New enum `profile_access_level` (`self`, `full`, `limited`, `blocked_by_you`, `none`). `profile_access` returns it. `'blocked'` becomes `'blocked_by_you'`, which says the direction.
   - New enum `follow_state` (`none`, `requested`, `following`). `get_profile.my_follow`, `get_profile.their_follow` and `follow_user` return it. `public.sender_follow_state(public.follow_status)` is the one mapping for the sender's view (a decline still reads `requested`).
   - The five `my_*` lists stay five functions: the spec names them, and merging them adds a parameter for no caller.
   - The two `in ('full', 'limited')` checks in `follow_user` and `block_user` stay inline: with the enum they are typed, and a helper for two sites would be a Middle Man.
2. **Section 7: name the exception.** Keep `furthest_episode`, `rating_sum` and `rating_count`. Root `AGENTS.md` section 7 says the season summary is a raw server input that S4 turns into a page and a rating before anything reaches the app.
3. **Blocking before the visibility choice: allowed.** It is a safety action. The spec and `supabase/AGENTS.md` say so, and 230 gets a case.
4. **`profile_access` and the new helpers: no `service_role` execute.** Revoked from `public`, `anon`, `authenticated` and `service_role`; 020 asserts all four.
5. **Suite 250 committing:** the spec's step 8 names it as the one exception.
6. **"Document it" tick:** stays ticked; the PR body is the document, refreshed here.
7. Applied migrations are not edited. One new migration drops and recreates `profile_access`, `get_profile` and `follow_user` (their return types change), adds the helpers and enums, replaces the other social function bodies with `create or replace`, and restates owners, revokes and grants.

## Expected files

- `supabase/schemas/01-types.sql` (or wherever enums live), `05-functions.sql`
- `supabase/migrations/<timestamp>_social_helpers_and_enums.sql`
- `supabase/tests/020`, `140` (if it lists invoker helpers), `210`, `220`, `230`, `240`, `250` where they read the renamed value or the new types
- `packages/core/src/supabase/database.types.ts` (regenerated) and `database.types.test.ts`
- `AGENTS.md` section 7, `supabase/AGENTS.md`, spec 0042 `index.md`, `docs/reviews/2026-12-17-feat-profile-visibility-follow-block.md` (a section on how this review was settled)
- `/sync` edits, if any

## Requirements

- Behaviour is unchanged except: the access value `blocked` reads `blocked_by_you`, three return types become enums, and `service_role` loses execute on the helpers.
- Every helper is `security invoker`, `search_path = ''`, owned by `postgres`, with no client grant. `lock_profile_pair` is `volatile`.
- The 17 public functions keep their names, arguments, `security definer`, `search_path = ''` and `authenticated` grant.
- Suite 250 still proves the lock order through the helper.

## Security considerations

The helpers run with the rights of the definer function that calls them, and no client can call them directly. `require_caller` keeps `auth.uid()` the only subject. No function returns anything new. Dropping and recreating three functions briefly removes them inside one migration transaction; the grants come back in the same transaction.

## Acceptance criteria

- No social function contains its own `auth.uid() is null` check or its own pair lock statement.
- `get_profile.access`, `my_follow`, `their_follow` and `follow_user` are unions in the generated types.
- A caller with no visibility choice can block (230).
- `profile_access` and the helpers have no execute for any role but `postgres` (020).
- All pgTAP suites, types check and the TypeScript checks pass.

## Automated checks

`pnpm exec supabase db reset` (local), `pnpm test:db`, `pnpm db:types:check`, `pnpm exec supabase db advisors`, `pnpm typecheck`, `pnpm lint`, `pnpm test`.

## Manual test steps

1. On the local stack, call `rpc/get_profile` as a user who blocked another, and check `access` reads `blocked_by_you`.
2. Call `rpc/follow_user` on a private profile and check it answers `requested`.
3. Call `rpc/block_user` as a user who has not chosen a visibility and check it succeeds.

## Asked separately

Pushing the new migration to production (`supabase db push --remote`, before the merge), the merge and the version bump.
