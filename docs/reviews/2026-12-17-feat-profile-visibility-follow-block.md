# Review, feat/profile-visibility-follow-block, 2026-12-17

**Reviewed by**: Claude Sonnet 5.5. The author model is Claude Opus 5.5. The Opus session then checked the findings against the SQL and the local database, and marked what it added or corrected as **Checked after**.
**Scope**: 26 files, branch vs main (plus untracked 250-social-races.test.sql)
**Verdict**: Approve with nits

## Summary
The change adds profile visibility, follows, blocks and 17 security definer functions behind no table grants. I traced who can run each function, search_path, null auth.uid(), check order, the 100 follows cap, lock order and the block versus follow race. I found no blocker and no major. The migration and the declarative schema files agree (I diffed every added line; the only differences are layout, plus the column and constraint move from ALTER to CREATE TABLE). A few small edge cases remain.

## Minor
### 🟡 Possible deadlock between follow_user and delete_own_account, `supabase/migrations/20261217114615_profile_visibility_follow_block.sql:661`
**Problem**: follow_user locks the target's profiles row, then inserts into user_follows, which does a FOR KEY SHARE check on the target's auth.users row. delete_own_account deletes that auth.users row first, then the cascade tries to delete the profiles row.
**Why it matters**: If both run inside the same few milliseconds, each waits for the other. Postgres aborts one with 40P01. If the deleter is chosen, a user's account deletion fails once and must be retried. **Checked after**: reproduced with two local sessions, both rolled back. Postgres raised `deadlock detected` and aborted `follow_user`, and the deletion went through. A direct `follow_user` call can lose the same way. The lock order rule in supabase/AGENTS.md does not cover the auth.users row.
**Suggested fix**: Accept and document it (the client retries on 40P01), or in a new migration have delete_own_account lock the caller's profiles row first with the same statement the other actions use. Mirror it in supabase/schemas/05-functions.sql. Do not edit the applied migration.

### 🟡 A declined sender can infer the decline when the owner goes public, `supabase/migrations/20261217114615_profile_visibility_follow_block.sql:628`
**Problem**: Going public turns pending rows to approved and deletes declined rows. A sender who read "requested" then reads "following" if they were pending, or "none" if they were declined.
**Why it matters**: The silent decline (AGENTS.md section 7) is broken for that case. Spec AC-10 names this as an accepted exception, so this is a known trade-off, not a surprise. Confirmed by reading.
**Suggested fix**: None needed. **Checked after**: the spec lists this as an accepted limit (`index.md:214`). Leaving the declined row in place would be worse, because the sender would read "requested" on a public profile.

### 🟡 Season summaries can show one episode's mark or score, `supabase/migrations/20261217114615_profile_visibility_follow_block.sql:398`
**Problem**: profile_shows returns, per season, watched_count, furthest_episode, rating_sum and rating_count. When a season has one watched or one rated episode, furthest_episode names that episode and rating_sum is its score.
**Why it matters**: AGENTS.md section 7 and AC-8 say never a single episode's mark. This is inherent in a season mean for one rated episode, but furthest_episode with watched_count 1 is not needed for that. Confirmed by reading.
**Suggested fix**: Decide it on purpose. **Checked after**: the spec asks for these exact fields (`index.md:147`), and `classifyShow` needs the furthest episode even when only one is watched (`index.md:187`), so hiding it would put shows on the wrong library page. The likely answer is to keep the fields and name this in the spec's accepted limits. S4 can then keep the raw summary on the server and send the app only the page and the rating.

### 🟡 Library and follower lists stop at 1000 rows without an error, `supabase/migrations/20261217114615_profile_visibility_follow_block.sql:335`
**Problem**: **Checked after**, this replaces the reviewer's first wording, which said every row comes back in one call. The API cuts every reply at `max_rows = 1000` (`supabase/config.toml:18`). `profile_movies`, `profile_shows`, `profile_games` and the five owner lists also have no final `order by`, so which rows survive the cut is not promised.
**Why it matters**: A caller that reads once gets a short library and no error, while `get_profile` still counts every row. Reproduced locally: a user with 1200 watched movies got `200 OK` and 1000 rows from `rpc/profile_movies`. No route calls these yet, so nobody is affected today.
**Suggested fix**: No signature change is needed. In S4, page each read with a fixed order and `.range()`, as `apps/server/lib/tracking/library-lists.ts:437` already does, and write the rule in `supabase/AGENTS.md` or the spec follow ups so it is not missed.

## How the minor findings were settled
Plan: `prompts/social-review-minor-findings.md`.
- Deadlock: fixed. `delete_own_account` locks the caller's profile first, in a new migration. The spec had accepted this overlap, which the review missed.
- Decline hint: no change, the spec accepts it.
- Season summary: fields kept, named in the spec's accepted limits, with a follow up for S4.
- 1000 rows: the paging rule is in the spec and `supabase/AGENTS.md`, with follow ups for S4 and S5.

## Nits
- ⚪ `AGENTS.md` section 11: "Clients hold no grant on the visibility columns". `authenticated` has table level select on profiles (04-policies.sql:76), so it can read its own visibility. It cannot write it. Reword to "no write grant".
- ⚪ `supabase/schemas/04-policies.sql` and the migration: functions also carry `service_role` execute through Supabase default privileges (seen locally in proacl). Harmless, since the project never uses that key, but the migration comment says "authenticated alone".
- ⚪ `supabase/tests/250-social-races.test.sql:1`: this suite commits real rows. A killed run leaves accounts that fail 030 and 040 until `supabase db reset`. The suite deletes them at the start of the next run, which is good; the file header could warn the reader.

## Strengths
- Every function is security definer with `search_path = ''`, takes the caller from auth.uid(), raises 42501 on null, and has execute revoked from public and anon. I confirmed locally that profile_access has no client grant and the others go to authenticated.
- One shared lock statement, sorted by user_id, in its own statement. EXPLAIN shows LockRows above Sort, so rows are locked in order. This removes the follow versus block, follow versus visibility and approve versus decline races, and removes deadlocks between those actions.
- Blocked, unchosen and missing accounts get the same BS005 from lists and follow, with no counts or cursors that differ. The cap counts a separate log, so unfollow and follow again does not reset it, and concurrent calls by one user are serialised on the caller's profiles row.
- A real two session race test (250) using pg_blocking_pids instead of sleeps.

## Test coverage
pgTAP 210 to 250 cover visibility, follows, cap, silent decline, blocks, library reads and the races. 010, 020, 030, 140, 170 and 200 are extended, and database.types.test.ts matches the new types. I did not run the suite (the local database was up, but I only ran read only checks inside rolled back transactions). Not covered: the deadlock above, a single episode exposure in a one episode season, and a list longer than 1000 rows.

## Second review, 2026-12-19 (Standards and Spec)
A two axis code review (`mattpocock-skills:code-review`, branch vs `main`) found no hard violation and no missing requirement. Every finding was settled in migration `20261219120000_social_helpers_and_enums` (plan: `prompts/social-code-review-findings.md`):
- Duplicated caller check and pair lock: now the helpers `require_caller` and `lock_profile_pair`. The library check is `require_library_access`.
- Text access values: `profile_access` returns the enum `profile_access_level`, and `blocked` is now `blocked_by_you`. `get_profile.my_follow`, `their_follow` and `follow_user` return the enum `follow_state`, so the generated types are unions. `sender_follow_state` is the one mapping for the sender's view.
- The five `my_*` lists stay five functions, since the spec names each one.
- Season summary against `AGENTS.md` section 7: the fields stay, and section 7 now names them as the one server only exception.
- `block_user` before a visibility choice: allowed on purpose (a safety action), written into the spec and `supabase/AGENTS.md`, and proven in 230.
- `service_role` execute on `profile_access` (also the nit above): revoked from it and from every new helper, and asserted in 020.
- Suite 250 committing: the spec's build step 8 now names it as the exception.
