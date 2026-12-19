# 0042. Profile visibility, follow and block model

**Date**: 2026-12-17
**Status**: Accepted

Scope feature: [S1. Visibility, follow and block model](../../scope/social.md) · GA tier

## Summary

This spec gives BeStats the database rules for Social: who may see a profile, who follows whom, and who is blocked. The database itself makes every one of those decisions, because any signed in user can call it directly without the app. Clients never touch the new tables; they call a small set of functions that check the caller first. This feature ships the whole database layer and its tests, with no route and no screen, so S2 to S6 only add routes and screens on top.

## Requirements

**User stories**:
- As a user, I want to decide whether others can see what I track, so that nothing about me is shown before I agree.
- As a private user, I want to approve each follower, so that only people I accept see my library.
- As a user, I want to block someone and look absent to them, so that they cannot follow or find me.
- As the owner of BeStats, I want these rules in Postgres, so that a direct request cannot get around the app.

**Acceptance criteria**. "Not found" always means the same answer as for an account that does not exist.

Visibility:
- **AC-1**: Every profile starts private with no choice made (`visibility_chosen_at` is null), including every profile that exists today. Until its owner chooses, every other user gets not found for it.
- **AC-2**: `set_profile_visibility` is the only way to write the visibility columns. A direct insert or update of either column by `authenticated` is refused with `42501`, while claiming and changing a username keeps working as before.
- **AC-3**: Going public approves every pending request and deletes every declined one, in the same transaction. Going private keeps every approved follower.

Reading:
- **AC-4**: `get_profile` matches an exact username, ignoring case. A partial name returns nothing.
- **AC-5**: The owner, anyone signed in on a public profile, and an approved follower of a private one get the full view: counts and library rows. A stranger, a sender whose request waits or was declined, and a removed follower of a private profile get only the account ID, username, visibility, follower and following counts and the two follow relations.
- **AC-6**: A user the owner blocked gets not found from `get_profile` and from every library read. The person who blocked gets the username and a blocked mark, with no counts and no library.
- **AC-7**: No read returns a time, a date or an email address. Library rows carry positions that repeat the owner's own page order.
- **AC-8**: TV rows cover tracked shows only and carry a summary per regular season, never an episode's own mark or score. Specials appear in no count and no season summary.

Following:
- **AC-9**: The database alone decides the status: `approved` on a public profile, `pending` on a private one. The client cannot send a status.
- **AC-10**: After a decline the sender still reads `requested`, on the profile and in their sent list, and the owner no longer sees the request. The sender can cancel and ask again. The one exception is AC-3: going public deletes the row, so `requested` turns into `none`.
- **AC-11**: A user with no username or no visibility choice cannot follow anyone, but can look at profiles.
- **AC-12**: A user can create at most 100 new follows in any rolling 24 hours, to public and private profiles together. Cancelling does not give one back. The 101st is refused with `BS006` and writes nothing. Repeating a follow that already exists does not count.
- **AC-13**: A user can approve or decline a request sent to them and remove a follower of theirs, and can never change another person's followers.

Blocking:
- **AC-14**: Blocking deletes follows and requests in both directions. Afterwards the blocked user's follow is answered not found. Unblocking restores nothing.
- **AC-15**: A user who was blocked first gets not found when trying to block back, unless their own block already exists.

Lists and account:
- **AC-16**: Followers, following, received requests, sent requests and blocked users can be read only by their owner, newest first.
- **AC-17**: Deleting an account removes its follows and blocks in both directions, and its follow log.
- **AC-18**: The tracking tables keep owner only access. `authenticated` and `anon` hold no privilege on the three new tables, and `anon` can run none of the new functions.

Consistency and docs:
- **AC-19**: Every action is safe to repeat and gives the same result. Two actions at the same moment never leave a follow across a block, a wrong status, or more than 100 follows in 24 hours.
- **AC-20**: `AGENTS.md` sections 1, 7, 8 and 11 and `supabase/AGENTS.md` describe the new rules, and the generated database types match the schema.

## Decision

**Chosen option**: Option 1: closed tables behind narrow database functions.

Follows, blocks and the follow log are tables that no client role can read or write. Every read and action is a `security definer` function (one that runs with its owner's rights) that takes the caller from `auth.uid()`, checks access through one shared helper, and returns only what that caller may see.

**Implementation skills**: `supabase` (`supabase/agent-skills`, `.agents/skills/supabase/`) · `supabase-postgres-best-practices` (`supabase/agent-skills`, `.agents/skills/supabase-postgres-best-practices/`)

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

### Data model sketch

New types: `profile_visibility` (`public`, `private`) and `follow_status` (`pending`, `approved`, `declined`).

**`profiles`** (two new columns):

| Column | Type | Rule |
|---|---|---|
| `visibility` | `profile_visibility` | not null, default `private` |
| `visibility_chosen_at` | `timestamptz` | null until the owner chooses; then the time of the latest change |

Check: `visibility = 'private' or visibility_chosen_at is not null`.

Grants: revoke insert and update on the table from `authenticated`, then grant both on the columns `user_id`, `username` and `username_changed_at` only. `guard_username_change` still owns the last one. The table keeps its select grant, so owners read their own visibility through RLS.

**`user_follows`** (one row per follower and followed person):

| Column | Type | Rule |
|---|---|---|
| `user_id` | `uuid` | the follower; references `auth.users`, cascade on delete |
| `followed_id` | `uuid` | the person followed; references `auth.users`, cascade on delete |
| `status` | `follow_status` | not null, no default |
| `approved_at` | `timestamptz` | set exactly when `status = 'approved'` (check) |
| `created_at`, `updated_at` | `timestamptz` | not null, default `now()`; `set_updated_at` trigger |

Primary key `(user_id, followed_id)`. Check `user_id <> followed_id`. Index `(followed_id, status)` for follower counts, requests and the cascade.

**`user_blocks`**: `user_id` (who blocked) and `blocked_id`, both referencing `auth.users` with cascade, and `created_at` not null default `now()`. Primary key `(user_id, blocked_id)`, check that they differ, index `(blocked_id)`.

**`user_follow_log`**: `id bigint generated always as identity primary key`, `user_id` referencing `auth.users` with cascade, `created_at` not null default `now()`. Index `(user_id, created_at)`. It never records who was followed.

Cardinality: an account has 0 or 1 profile; accounts follow and block accounts N:M; an account has many log entries.

All three new tables enable and force RLS and have the four owner policies on `user_id` that the security sweep asks for, but no client role gets any grant. The policies are the second lock if a grant ever slips in.

### State transitions

| From | Event | To |
|---|---|---|
| no row | follow a public profile | `approved` |
| no row | follow a private profile | `pending` |
| `pending` | owner approves, or goes public | `approved` |
| `pending` | owner declines | `declined` |
| `declined` | owner goes public | no row |
| any | sender unfollows or cancels | no row |
| `approved` | owner removes the follower | no row |
| any | either side blocks, or either account is deleted | no row |

### Access helper

`profile_access(p_viewer uuid, p_owner uuid)` returns the enum `profile_access_level` and is the one place that decides. It is `stable` and `security invoker`, executable by no role but its owner (`service_role` included), and called only from the functions below. The first rule that matches wins:

1. Either ID is null → `none`.
2. Viewer is the owner → `self` when the owner has a profile row, else `none`.
3. Viewer blocked the owner → `blocked_by_you`.
4. Owner blocked the viewer → `none`.
5. Owner has no profile row or has not chosen → `none`.
6. Owner is public, or the viewer's follow is `approved` → `full`.
7. Otherwise → `limited`.

### API surface

There is no HTTP route in this feature. These are Postgres functions in `public`, called through Supabase RPC with the caller's bearer token. All are `security definer`, owned by `postgres`, with `search_path = ''`, and executable by `authenticated` only. Each takes its caller from the helper `require_caller`, which raises `42501` when `auth.uid()` is null.

The rules they share live in `security invoker` helpers that no role but `postgres` may execute: `require_caller`, `lock_profile_pair`, `profile_access`, `require_library_access` (raises `BS005` unless access is `self` or `full`) and `sender_follow_state` (the sender's view of a follow, so a decline reads `requested`).

Reads (`stable`):

| Function | Returns | Key errors |
|---|---|---|
| `get_profile(p_username text)` | 0 or 1 row: `user_id`, `username`, `access` (`self`, `full`, `limited`, `blocked_by_you`), `visibility`, `follower_count`, `following_count`, `my_follow`, `their_follow`, `movies_watched`, `episodes_watched`, `shows_tracked`, `games_finished` | none; not found is 0 rows |
| `profile_movies(p_user_id uuid)` | `movie_id`, `state` (`planned`, `watched`), `rating`, `list_position` | `BS005` |
| `profile_shows(p_user_id uuid)` | `show_id`, `activity_position`, `tracked_position`, `watched_position`, `seasons` (jsonb) | `BS005` |
| `profile_games(p_user_id uuid)` | `game_id`, `status`, `rating`, `list_position` | `BS005` |
| `my_followers()`, `my_following()`, `my_follow_requests()`, `my_sent_requests()`, `my_blocked()` | `user_id`, `username`, `list_position` | none; an empty list is 0 rows |

- A `limited` row has null in the four tracking counts. A `blocked_by_you` row has null in everything except `user_id`, `username` and `access`.
- `access` is the enum `profile_access_level`; `my_follow`, `their_follow` and the `follow_user` result are the enum `follow_state` (`none`, `requested`, `following`); `state` is `text`. Positions and counts are `bigint`, and positions start at 1.
- A null, empty, untrimmed or badly formed `p_username` simply matches nothing: 0 rows, no error.
- `my_follow` and `their_follow` are `none`, `requested` or `following`. A declined row reads `requested` in `my_follow` and `none` in `their_follow`. On your own profile both are `none`.
- The three `profile_*` reads answer only for `self` and `full`. Every other access, including `limited` and `blocked_by_you`, raises the same `BS005`, so access lost between two calls never looks like an empty library.
- `seasons` is an array ordered by `season_number`, one object per regular season with a watched or rated episode: `season_number`, `watched_count`, `furthest_episode` (null when nothing is watched), `rating_sum`, `rating_count`. A season with ratings and nothing watched has `watched_count` 0 and a null `furthest_episode`. The array is `[]` for a show with neither.
- Callers page with PostgREST `order`, `range` and an exact count on the position column: 50 per page for the five lists. The library pages keep today's page size and 500 title ceiling.

Actions (`volatile`). Each takes `p_user_id uuid` except the first:

| Function | Effect | Returns | Key errors |
|---|---|---|---|
| `set_profile_visibility(p_visibility public.profile_visibility)` | saves the choice and applies AC-3 | void | `BS007` no username yet, `22004` null value |
| `follow_user` | creates the follow, or returns the one that exists | `following` or `requested` | `BS005`, `BS006`, `BS007`, `BS008` |
| `unfollow_user` | deletes the caller's follow or request, whatever its status | void | none |
| `approve_follow` | `pending` to `approved`; already approved is a success | void | `BS005` when no request is pending: missing, cancelled or declined |
| `decline_follow` | `pending` to `declined`; a missing or declined request is a success | void | `BS005` when already approved |
| `remove_follower` | deletes an approved follower; leaves a waiting or declined request alone | void | none |
| `block_user` | adds the block and deletes both follows; an existing block is a success | void | `BS005` |
| `unblock_user` | deletes the caller's block | void | none |

App error codes, continuing `BS001` to `BS004`: `BS005` `not_found`, `BS006` `follow_limit_reached`, `BS007` `profile_not_ready`, `BS008` `blocked_by_you`. Acting on yourself is `BS005`.

`follow_user` checks in this order: own profile ready (`BS007`), own block on the target (`BS008`), target access (`BS005`), an existing row (return it, with nothing written), the cap (`BS006`), then the log entry and the follow. `block_user` returns success for an existing block before it checks access. It does not ask for the caller's own visibility choice: blocking is a safety action, open before the choice.

### Value sourcing

| Action | Value produced / displayed | Source |
|---|---|---|
| every function | the caller | `auth.uid()` from the verified token, never an argument |
| `get_profile` | the account | `profiles` by `lower(username) = lower(p_username)`, the existing unique index |
| `get_profile` | `access` | `profile_access(auth.uid(), profile.user_id)` |
| `get_profile` | `follower_count` / `following_count` | `user_follows` rows with status `approved`, by `followed_id` / by `user_id` |
| `get_profile` | `my_follow`, `their_follow` | the `user_follows` row in each direction, mapped as above |
| `get_profile` | `movies_watched` | `user_movie_state` rows with `watched_at` set |
| `get_profile` | `episodes_watched` | `user_episode_state` rows with `watched_at` set and `season_number >= 1`, untracked shows included |
| `get_profile` | `shows_tracked` / `games_finished` | `user_show_state` rows / `user_game_state` rows with status `finished` |
| `profile_movies` | `state` | `in_watchlist` → `planned`; `watched_at` set → `watched`; a row with neither is left out |
| `profile_movies` | `list_position` | row number within the state: `watchlisted_at` or `watched_at` newest first, then `movie_id` |
| `profile_shows` | the rows | `user_tracked_shows` filtered by `p_user_id` (the definer bypasses RLS, so this filter is the boundary) |
| `profile_shows` | `activity_position` | `last_activity_at` newest first, then `show_id` (Up next order and the 500 ceiling) |
| `profile_shows` | `tracked_position` | `tracked_at` newest first, then `show_id` (the Upcoming tiebreak) |
| `profile_shows` | `watched_position` | `last_watched_at`, else `tracked_at`, newest first, then `show_id` (Watched order) |
| `profile_shows` | `seasons` | `user_episode_state` grouped by season, `season_number >= 1`; ratings count whether or not the episode is watched |
| `profile_games` | `list_position` | row number within the status: `added_at`, `started_at` or `finished_at` newest first, then `game_id` |
| S4, from `seasons` | library page of a show | core's `classifyShow`, with a watched set holding one `episodeKey`: the `furthest_episode` of the highest season whose `watched_count` is above 0, or an empty set (it only reads the furthest one) |
| S4, from `seasons` | season and show rating | `rating_sum / rating_count` per season into core's `showRating`, so the show mean rule stays in core |
| `profile_shows` | `watched_count`, `furthest_episode` | per season, over rows with `watched_at` set: the number of rows, and the highest `episode_number` |
| every path to `approved` | `approved_at` | `now()`, when following a public profile, in `approve_follow`, and when going public |
| the five lists | `username` | `profiles` of the other account |
| the five lists | `list_position` | followers and following: `approved_at`; requests, sent and blocked: `created_at`; newest first, then the other `user_id` |
| `my_following` / `my_sent_requests` | which rows | status `approved` / status `pending` or `declined`, with no field telling those two apart |
| `follow_user` | the new status | the target's `visibility`, read after the locks |
| `follow_user` | the 24 hour count | `user_follow_log` rows of the caller with `created_at > now() - interval '24 hours'`; older ones are deleted first |
| `set_profile_visibility` | `visibility_chosen_at` | `now()` on the first choice and on each change; the same value again changes nothing |

### Key invariants

- No follow exists between two accounts when either has blocked the other.
- Only functions write follows, blocks, the log and visibility.
- **Locks**: `follow_user`, `unfollow_user`, `approve_follow`, `decline_follow`, `remove_follower`, `block_user` and `unblock_user` first lock the `profiles` rows of both people with `for no key update`, always ordered by `user_id`, and only then read any state. `set_profile_visibility` locks the caller's row. The lock is its own statement, `perform public.lock_profile_pair(caller, p_user_id)`, which runs `perform 1 from public.profiles as p where p.user_id in (p_one, p_two) order by p.user_id for no key update`, never part of a CTE with the reads: each later statement then sees what the other transaction committed. A missing row is simply not locked. One order means no deadlock between them.
- `delete_own_account` locks the caller's `profiles` row first too, then deletes the `auth.users` row, so a follow and a deletion cannot deadlock. Still accepted: two people who follow each other and delete their accounts at the same moment, or a deletion made outside this function (the Supabase dashboard), can make Postgres cancel one of the two. The cancelled call fails visibly and can be repeated.
- A declined request never becomes a follower without a new request.
- Function bodies qualify every column with a table alias, because `returns table (user_id, username, status ...)` makes variables with the same names.
- No function returns a `timestamptz` or `date` column, and nothing returns the `declined` status.
- Counts and positions are worked out per request, never stored.
- **Long lists**: the API cuts every response at `max_rows` (1000, `supabase/config.toml`) with no error, and the three library reads and five owner lists promise no row order. A caller reads them in pages, with a fixed order that ends in a unique column and `.range()`, until a page comes back short. Reading once would show a shorter library than `get_profile` counts.

### Security model

- Public to signed in users, inside the app only. `anon` has nothing here.
- Compliance scope: GDPR. Viewing history, ratings and the social graph are personal data. The season summary, the missing times and the closed tables are data minimisation. `visibility_chosen_at` records when the choice was made.
- An account ID is returned to people who may see the profile. It grants nothing: every function checks access again.
- Accepted limits: `username_available` still tells anyone that a name is taken, even one whose owner blocked them or has not chosen. Page order hints at what was recent. A declined sender who sees Requested turn into Follow when the owner goes public can guess the decline. A season summary names the furthest watched episode, and the score of a season with one rated episode is that episode's score; page placement and season means need both. Profile lookups have no rate limit yet (Follow-up).
- The security sweep names each definer function by exact signature. A new one fails it until someone adds it on purpose.
- Functions log nothing. Routes added later log an event and an outcome class only (AGENTS.md section 11).

### Critical test scenarios

- Happy path: A follows private B, B approves, A's read turns from `limited` to `full` and the library reads answer, verifies **AC-5**, **AC-9**, **AC-13**.
- Access matrix: owner, stranger, waiting, declined, approved, removed, blocked and blocker, each against `get_profile` and all three library reads, verifies **AC-5**, **AC-6**.
- Silent decline: after a decline the sender reads `requested` everywhere and the owner reads nothing; going public then deletes that row and does not approve it, verifies **AC-3**, **AC-10**.
- Cap: with 100 log rows inside 24 hours the next follow raises `BS006` and writes nothing; with one of them older than 24 hours it succeeds; cancelling does not free a place, verifies **AC-12**.
- Block: follows go both ways, the blocked user's follow and block answer `BS005` exactly as for a random ID, verifies **AC-14**, **AC-15**.
- Direct access: `authenticated` is refused on each new table for all four commands and on the visibility columns; `anon` is refused on every function, verifies **AC-2**, **AC-18**.
- Races, in two sessions: follow against a visibility change, follow against a block, two follows at 99, and two people following each other, verifies **AC-19**.

## Build plan

Ordered for the Tracer Bullet approach: this is the foundation slice, so it goes end to end inside the database, the visibility thread first. The schema ships as **one migration**, written by hand from `supabase/schemas/`, because the CLI diff does not read those files or track grants.

Edit the schema files and the migration together: types and tables in `02-tables.sql`, the `set_updated_at` trigger in `03-triggers.sql`, RLS, policies and table grants in `04-policies.sql` (replace the table wide `profiles` grant there), functions and their grants in `05-functions.sql`. Every new table and function starts with an explicit `revoke all ... from public, anon, authenticated`, because Supabase's default privileges grant them.

1. Add the two types, the `profiles` columns, the check and the column grants. Update the `profiles` comment in `02-tables.sql` and the privilege assertion in `170-profiles-username.test.sql`, which reads table wide insert and update today: check `has_column_privilege` on `username` (allowed) and on both visibility columns (refused). Satisfies **AC-1**, **AC-2**.
2. Add `user_follows`, `user_blocks` and `user_follow_log` with constraints, indexes, trigger, forced RLS, owner policies and no client grants. Satisfies **AC-17**, **AC-18**.
3. Add `profile_access`, `get_profile` and `set_profile_visibility`. Satisfies **AC-1**, **AC-3**, **AC-4**, **AC-5**, **AC-6**, **AC-7**.
4. Add `follow_user`, `unfollow_user`, `approve_follow`, `decline_follow` and `remove_follower`, with the locks and the cap. Satisfies **AC-9**, **AC-10**, **AC-11**, **AC-12**, **AC-13**, **AC-19**.
5. Add `block_user` and `unblock_user`. Satisfies **AC-14**, **AC-15**, **AC-19**.
6. Add `profile_movies`, `profile_shows` and `profile_games`. Satisfies **AC-5**, **AC-6**, **AC-7**, **AC-8**.
7. Add the five owner lists. Satisfies **AC-10**, **AC-16**.
8. Write the pgTAP suites: `210-profile-visibility`, `220-follows`, `230-blocks` and `240-profile-library`. Extend 010, 020 and 030 for the new tables, 140 with the named exceptions and a check that none of the new functions returns a time or date, and 200 for the cascade in both directions. Read the return columns from `proallargtypes` by `proargmodes`, not `prorettype`, and check the inside of `seasons` by its keys in 240. Each new suite inserts its own `auth.users` and `profiles` rows as `postgres` inside its rolled back transaction; `supabase/seed.sql` stays as it is, since other tests rely on it. The one exception is `250-social-races` (step 9's race check, automated): two real sessions cannot see uncommitted rows, so it commits its accounts and deletes them at the start and end of each run. Satisfies **AC-1** to **AC-18**.
9. Run the two session race check in [verify.md](verify.md). Satisfies **AC-19**.
10. Regenerate the database types with `pnpm db:types`, and rewrite `AGENTS.md` sections 1, 7, 8 and 11 and `supabase/AGENTS.md`. Satisfies **AC-20**.
11. Push the migration to production before merging the PR, once the owner approves (`docs/deploy.md`). It only adds objects and narrows a grant that the deployed server does not use beyond `user_id` and `username`. Satisfies **AC-1**, **AC-2**.

## Consequences

**Positive**:
- A direct request meets the same rules as the app.
- S2 to S6 need no new table, and the follow and block rules live in one place.
- Existing users stay invisible until they choose.

**Negative / tradeoffs**:
- 17 new `security definer` functions bypass RLS. A mistake in one is a leak, so each needs its own tests and a named place in the sweep.
- Rules written in SQL are harder to read and change than TypeScript.
- Follows of one very popular account wait for each other briefly.
- `set_profile_visibility` works as soon as the migration is live. Until S2 ships, someone calling the database by hand could publish their own profile before `/privacy` covers it. The owner of BeStats accepted this; shipping S2 right after S1 keeps the gap short.
- A blocked person cannot block back, so if they are unblocked later they must block then.
- The log of a user who stops following keeps up to 100 bare times until their next follow or account deletion.

**Neutral**:
- `profiles` moves from table wide to column grants, so a future client written column needs its own grant.
- No new environment variable, dependency or service.

## Follow-up

- [ ] S2: cover the follow graph, blocks and visibility choice in `/privacy`, `/terms` and `docs/store-privacy-labels.md`, and ship soon after S1.
- [ ] S4: decide on a lookup rate limit at the route, and map `BS005` to `BS008` to `/api/v1` errors.
- [ ] S4: the type generator marks function columns as never null, so parse `get_profile` rows with Zod.
- [ ] S4: read the library in pages (Key invariants, Long lists), and keep the season summary on the server: the app gets only the library page and the ratings worked out from it.
- [ ] S5: read the owner lists in pages too.
- [ ] S5: decide where sent requests appear in the app.
- [ ] S6: check whether the App Store needs a way to report a username, beside blocking.
