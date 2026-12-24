# supabase

The database: declarative schema in `schemas/` (`schema_paths` in `config.toml`), the migrations copied from it in `migrations/`, pgTAP suites in `tests/`. Load the `supabase-postgres-best-practices` skill before changing any of it. Governed by specs 0001, 0024 and 0042.

## Data model

- One table per media shape, so a TMDB movie ID and TV ID never collide; each primary key is `(user_id, <external id>)`, which makes repeated writes idempotent.
- Movie row: planned flag, watched timestamp, optional 1 to 10 rating. Checks: never planned and watched at once; a rating needs a watched timestamp.
- Episode row: TMDB episode ID plus show ID, season and episode number for ordering, watched timestamp, optional 1 to 10 rating.
- `user_show_state`: `user_id`, `show_id`, `tracked_at` and timestamps, nothing more. The spec 0020 contract migration (`20261010120000_show_tracking_contract.sql`) dropped the status columns, the `tv_status`, `status_source` and `show_hold` enums and every status function; `user_tracked_shows` is the one view.
- `user_game_state`: one row per user and game with `status` (`game_status` enum), `rating`, and `added_at`, `started_at`, `finished_at`. Checks: a rating only on Playing or Finished, and each of those has its timestamp.
- No catalog metadata and no season or show rating is stored; both are derived at read time.
- `profiles` holds the username and the visibility (Social, below). The username is unique ignoring case, changeable once per rolling week, both enforced in the database (trigger `guard_username_change`, SQLSTATE `BS002`). Only its owner reads the row. `public.username_available(text)` is a `security definer` function and the one `anon` may call, a named exception in `tests/140-security-sweep.test.sql`.
- `public.delete_own_account()` is `security definer` too (spec 0033, child 0036): no argument, it deletes `auth.uid()`'s auth user and the cascade removes every row of theirs. Only `authenticated` may execute it; it is also a named exception in `140-security-sweep` and is proven by `tests/200-delete-own-account.test.sql`. The project still never uses the service role key.

## Social (spec 0042)

- `profiles.visibility` (`public`, `private`) and `visibility_chosen_at`, null until the owner chooses. `authenticated` writes `profiles` by column grant (`user_id`, `username`, `username_changed_at`), so a new client written column needs its own grant; only `set_profile_visibility` writes the visibility.
- `profiles.visibility_prompt_dismissed` (spec 0043): false until the owner closes the one time visibility sheet without choosing. `authenticated` may update it (a column grant, update only, never insert), and no `security definer` function reads it, so nobody else learns of it. `tests/210-profile-visibility` covers the owner, a stranger and a missing row.
- `user_follows` (`user_id` follows `followed_id`; `pending`, `approved` or `declined`), `user_blocks` (`user_id` blocked `blocked_id`), `user_follow_log` (bare times for the cap of 100 new follows in 24 hours) and `profile_lookup_log` (bare times for the cap of 300 profile lookups in an hour, spec 0044). No client role holds any grant on them; the owner policies are only the second lock.
- 18 `security definer` functions are the only way in: `find_profile`, `my_profile`, `profile_movies`, `profile_shows`, `profile_games`, `my_followers`, `my_following`, `my_follow_requests`, `my_sent_requests`, `my_blocked`, `set_profile_visibility`, `follow_user`, `unfollow_user`, `approve_follow`, `decline_follow`, `remove_follower`, `block_user`, `unblock_user`.
- `find_profile(p_username)` (spec 0044) is the only way a client reads a profile. It counts lookups, ones that find nothing too (a determined direct caller can avoid the count, an accepted limit: spec 0044, Security model), deletes the caller's entries older than an hour, and raises `BS009` at the cap without writing. The log never holds the name looked up. It then returns `get_profile`, which no client role may execute any more: only `find_profile` and `my_profile` call it, with their owner's rights. Proven by `tests/270-profile-lookup`.
- `my_profile()` (spec 0045) returns the caller's own counts and takes no argument. It calls `get_profile` with the caller's username, so your own card and what others see come from one query, and as a definer it may call `get_profile`, which `authenticated` cannot. No profile row gives zero rows. Proven by `tests/260-my-profile`.
- `profile_access(viewer, owner)` alone decides who sees what (enum `profile_access_level`: `self`, `full`, `limited`, `blocked_by_you`, `none`). A function that returns another person's data calls it first; the library reads do it through `require_library_access`. Callers read a follow as the enum `follow_state` (`none`, `requested`, `following`), the sender's side through `sender_follow_state`.
- The helpers (`require_caller`, `lock_profile_pair`, `profile_access`, `require_library_access`, `sender_follow_state`) are `security invoker`, and no role but `postgres` may execute them, `service_role` included (`tests/020`). Every social function takes its caller from `require_caller`.
- No function returns a time, a date or the `declined` status: lists carry positions, and a declined sender reads `requested`.
- App errors: `BS005` not found (missing, blocked and not chosen alike), `BS006` follow limit, `BS007` the caller has no username or no visibility choice (following needs the choice; blocking, a safety action, does not), `BS008` the caller blocked this person, `BS009` hourly lookup limit.
- Every action between two people first calls `perform public.lock_profile_pair(caller, other)`, which locks both `profiles` rows in `user_id` order, in a statement of its own, before it reads anything. Keep that in any new one: it is what stops a follow from slipping past a block. `delete_own_account` locks the caller's profile first for the same reason. `tests/250-social-races` proves both with two real sessions; unlike the other suites it commits, and deletes its accounts at the end.
- Read `profile_movies`, `profile_shows`, `profile_games` and the `my_*` lists in pages, with a fixed order that ends in a unique column and `.range()`: the API cuts a response at `max_rows` (1000) with no error.

## Security

RLS is on for every user-owned table; policies constrain select, insert, update and delete to `auth.uid()`, including the `with check` on new rows. `tests/030-cross-user-isolation` and `140-security-sweep` prove it; extend them with every new table or function. A new `security definer` function fails 140 until it is named there on purpose.

## Workflow

- Change `schemas/`, add the matching migration, then regenerate types with `pnpm db:types` (`pnpm db:types:check` confirms they match). The CLI's `db diff` reads neither `schemas/` nor grants, so copy the change into the migration by hand. `supabase migration new` waits on stdin in an unattended shell: add `</dev/null`.
- `pnpm test:db` runs pgTAP against the local stack (`pnpm dev:docker`). Leftover verify fixtures fail 030 and 040, so `supabase db reset` first.
- Remote pushes (`db push`, `config push`): root `AGENTS.md` "Commands and repo facts" and [docs/deploy.md](../docs/deploy.md).
