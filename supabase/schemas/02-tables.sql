-- Private user tracking state: three tables, one per media shape.
--
-- Spec 0001 keeps movies, shows and episodes in separate tables so a TMDB movie
-- id and a TMDB TV id can never collide (AGENTS.md section 8, "Catalog
-- identity"). No TMDB catalog metadata is stored here and no season or show
-- rating column exists anywhere: both are derived at read time (AGENTS.md
-- section 9), so nothing stored can go stale or disagree with the rules.
--
-- Each table's primary key is `(user_id, <tmdb id>)`. That is what makes a
-- repeated write idempotent by construction rather than by convention, and it
-- also means every row level security predicate on `user_id` is served by an
-- index that already had to exist.

-- One row per person per TMDB movie. A movie is planned or watched, never both,
-- and a score lives only on a watched movie (AGENTS.md section 7,
-- prompts/movie-plan-watched-exclusive.md at v0.0.105). The two checks below hold that
-- whatever a client sends; the functions in `05-functions.sql` clear the other
-- fields in the same statement.
create table public.user_movie_state (
  user_id uuid not null references auth.users (id) on delete cascade,
  movie_id integer not null,
  in_watchlist boolean not null default false,
  -- Null means not watched. A timestamp doubles as the watched flag and the
  -- history entry, so no separate boolean can drift away from it.
  watched_at timestamptz,
  rating smallint,
  -- When the movie was last planned, which is the watchlist page's order
  -- (spec 0008). It is owned by `user_movie_state_set_watchlisted_at` in
  -- `03-triggers.sql`, so no client can choose it. It means something only
  -- while `in_watchlist` is true, and it is kept on unplan so Undo can put the
  -- movie back in its old place.
  watchlisted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_movie_state_pkey primary key (user_id, movie_id),
  constraint user_movie_state_movie_id_check check (movie_id > 0),
  constraint user_movie_state_rating_check check (rating between 1 and 10),
  -- A planned row always has a time to sort by.
  constraint user_movie_state_watchlisted_at_check
    check (not in_watchlist or watchlisted_at is not null),
  constraint user_movie_state_plan_or_watched_check
    check (not (in_watchlist and watched_at is not null)),
  constraint user_movie_state_rating_needs_watched_check
    check (rating is null or watched_at is not null)
);

-- The two private list reads (spec 0008), one per kind of row. Each is
-- partial, so it holds only the rows its read can use, and each ends in
-- `movie_id`, the tiebreak, so the order comes straight off the index. The
-- first holds only planned movies not yet watched, the ones Watchlist and
-- Upcoming classify (spec 0020, AC-13). Since a watched movie can no longer be
-- planned, its `watched_at is null` is redundant but harmless.
create index user_movie_state_watchlist_idx
  on public.user_movie_state (user_id, watchlisted_at desc, movie_id)
  where in_watchlist and watched_at is null;

create index user_movie_state_watched_idx
  on public.user_movie_state (user_id, watched_at desc, movie_id)
  where watched_at is not null;

-- One row per person per TMDB show: the show is tracked while the row exists
-- (spec 0020, AC-1), and untracked otherwise. There is no hold and no status:
-- which library page it sits on is never stored; it is worked out per request
-- from its episodes and TMDB.
create table public.user_show_state (
  user_id uuid not null references auth.users (id) on delete cascade,
  show_id integer not null,
  -- When the show was tracked, the Watchlist order's fallback for a show with
  -- nothing watched (spec 0020, AC-9). Owned by
  -- `user_show_state_set_tracked_at` in `03-triggers.sql`, so no client
  -- chooses it; only `restore_show_tracking` puts back an earlier one.
  tracked_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_show_state_pkey primary key (user_id, show_id),
  constraint user_show_state_show_id_check check (show_id > 0)
);

-- No index beyond the primary key, on purpose. The one list read,
-- `user_tracked_shows` (spec 0020, AC-16), orders by an aggregate over the
-- episode rows, which no index can serve. It reaches one person's rows through
-- this table's primary key and `user_episode_state_show_order_idx`, then sorts
-- at most 500 groups in memory.

-- One row per person per TMDB episode. Deliberately not tied to
-- `user_show_state` by a foreign key: AGENTS.md section 7 requires episode
-- history and ratings to survive Stop tracking, which deletes the show row,
-- so an episode row can exist on its own.
create table public.user_episode_state (
  user_id uuid not null references auth.users (id) on delete cascade,
  episode_id integer not null,
  show_id integer not null,
  -- Zero is the TMDB specials season. It is storable here and excluded from
  -- progress and calculated ratings in TypeScript (AGENTS.md section 7).
  season_number smallint not null,
  episode_number smallint not null,
  watched_at timestamptz,
  rating smallint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_episode_state_pkey primary key (user_id, episode_id),
  constraint user_episode_state_episode_id_check check (episode_id > 0),
  constraint user_episode_state_show_id_check check (show_id > 0),
  constraint user_episode_state_season_number_check check (season_number >= 0),
  constraint user_episode_state_episode_number_check check (episode_number >= 1),
  constraint user_episode_state_rating_check check (rating between 1 and 10)
);

-- Serves the one read the primary key cannot: one person's episodes for one
-- show, already in display order.
create index user_episode_state_show_order_idx
  on public.user_episode_state (user_id, show_id, season_number, episode_number);

-- Who may see a profile (spec 0042). Everyone signed in, or approved followers
-- only.
create type public.profile_visibility as enum ('public', 'private');

-- One row per person who has chosen a username (prompts/account-username.md at v0.0.105).
-- It holds only what the auth account does not, which is what AGENTS.md section
-- 8 asks before a profile table exists: the name and who may see the profile.
-- Only its owner reads the row itself. Another person reaches it through
-- `get_profile` in `05-functions.sql`, which decides what they may see.
--
-- A profile starts private with no choice made, and until its owner chooses it
-- answers not found to everyone else (spec 0042, AC-1): an unanswered prompt is
-- not consent. `visibility_chosen_at` is the time of the latest choice. Both
-- columns are written by `set_profile_visibility` alone; `authenticated` holds
-- no insert or update on them (`04-policies.sql`).
--
-- `visibility_prompt_dismissed` remembers that the owner closed the one time
-- visibility sheet with Not now (spec 0043, AC-5), so it never opens again on
-- any device. Its owner may write it; it changes nothing anyone else sees and
-- no function returns it to another person.
--
-- The rules live on the table, not in the app, so a direct API write obeys
-- them too: the two checks hold the format and the reserved names (both kept
-- equal to `packages/core/src/auth/username.ts` by `packages/core/src/auth/username.test.ts`), the index below
-- holds uniqueness ignoring case, and `guard_username_change` in
-- `03-triggers.sql` owns `username_changed_at` and the weekly lock.
create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  username text not null,
  username_changed_at timestamptz not null default now(),
  visibility public.profile_visibility not null default 'private',
  visibility_chosen_at timestamptz,
  visibility_prompt_dismissed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Nothing is public that its owner did not choose to make public.
  constraint profiles_public_is_chosen_check
    check (visibility = 'private' or visibility_chosen_at is not null),
  constraint profiles_username_format_check
    check (username ~ '^[A-Za-z0-9_.-]{2,30}$' and username !~ '^[.-]|[.-]$'),
  constraint profiles_username_reserved_check
    check (lower(username) <> all (array[
      'admin', 'administrator', 'root', 'support', 'help', 'bestats',
      'system', 'moderator', 'staff', 'official', 'tmdb', 'api', 'account',
      'null', 'undefined'
    ]))
);

-- Stored as typed, unique as lowercased: `Kris` and `kris` are one name. Also
-- the index `username_available` reads.
create unique index profiles_username_lower_key
  on public.profiles (lower(username));

-- A game's place in a person's list (spec 0024, AGENTS.md "Games"). Set by
-- hand, any status to any other in one click; nothing is derived from
-- progress, so there is no Dropped, Paused or computed status.
create type public.game_status as enum ('want_to_play', 'playing', 'finished');

-- One row per person per IGDB game (spec 0024): the game is in the list while
-- the row exists, and removing it deletes the row. A game id lives only here,
-- so an IGDB id can never collide with a TMDB id (AGENTS.md section 8,
-- "Catalog identity"), and no IGDB metadata is stored, the same rule as TMDB.
--
-- The checks hold the games rules whatever a client sends: a score only on
-- Playing or Finished, and the date each of those needs. Nothing clears a
-- score silently, so the write that moves a game back to Want to play nulls it
-- in the same statement. The five dates belong to `set_game_timestamps` in
-- `03-triggers.sql`, so no client can choose them.
create table public.user_game_state (
  user_id uuid not null references auth.users (id) on delete cascade,
  game_id integer not null,
  status public.game_status not null,
  rating smallint,
  -- When the game last became Want to play (or was added), the Want to play
  -- order. Started is the first time it became Playing, finished the latest
  -- time it became Finished, each its own tab's order.
  added_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_game_state_pkey primary key (user_id, game_id),
  constraint user_game_state_game_id_check check (game_id > 0),
  constraint user_game_state_rating_check check (rating between 1 and 10),
  -- A score only on a game being played or finished (AGENTS.md "Games").
  constraint user_game_state_rating_needs_status_check
    check (rating is null or status in ('playing', 'finished')),
  -- Each of those has the date its tab sorts by. No order between the two: a
  -- game set straight to Finished and replayed later starts after its finish.
  constraint user_game_state_playing_started_check
    check (status <> 'playing' or started_at is not null),
  constraint user_game_state_finished_at_check
    check (status <> 'finished' or finished_at is not null)
);

-- No index beyond the primary key, on purpose (spec 0024, AC-12). A tab holds
-- at most 500 games per person, which the key's `user_id` prefix scan and an
-- in memory sort serve. G5 adds a partial index only if `EXPLAIN` on real data
-- shows it needs one.

-- Where a follow stands (spec 0042). `declined` is kept as a row so the sender
-- still reads "requested"; no function ever returns it.
create type public.follow_status as enum ('pending', 'approved', 'declined');

-- What a function tells a caller about a follow (spec 0042). It has no
-- `declined`: the sender of a declined request reads `requested`.
create type public.follow_state as enum ('none', 'requested', 'following');

-- What `profile_access` decides a viewer may see of an owner (spec 0042).
-- `blocked_by_you` is the viewer's own block; being blocked reads `none`.
create type public.profile_access_level as enum (
  'self', 'full', 'limited', 'blocked_by_you', 'none'
);

-- One row per follower and followed person (spec 0042): `user_id` follows
-- `followed_id`. The status has no default on purpose: only `follow_user` in
-- `05-functions.sql` writes a new row, and it decides the status from the
-- followed person's visibility. No client role holds a grant on this table.
create table public.user_follows (
  user_id uuid not null references auth.users (id) on delete cascade,
  followed_id uuid not null references auth.users (id) on delete cascade,
  status public.follow_status not null,
  -- The order of both follower lists.
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_follows_pkey primary key (user_id, followed_id),
  constraint user_follows_not_self_check check (user_id <> followed_id),
  constraint user_follows_approved_at_check
    check ((status = 'approved') = (approved_at is not null))
);

-- Serves the other direction: follower counts, the requests waiting for one
-- person, and the cascade when the followed account is deleted.
create index user_follows_followed_idx
  on public.user_follows (followed_id, status);

-- One row per person and someone they blocked (spec 0042): `user_id` blocked
-- `blocked_id`. No follow exists between two people while either has blocked
-- the other; `block_user` deletes both and `follow_user` refuses new ones.
create table public.user_blocks (
  user_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint user_blocks_pkey primary key (user_id, blocked_id),
  constraint user_blocks_not_self_check check (user_id <> blocked_id)
);

-- For the cascade when the blocked account is deleted.
create index user_blocks_blocked_idx
  on public.user_blocks (blocked_id);

-- One bare time per new follow, for the cap of 100 in any rolling 24 hours
-- (spec 0042, AC-12). It never records who was followed, and `follow_user`
-- deletes the entries older than the window.
create table public.user_follow_log (
  id bigint generated always as identity,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint user_follow_log_pkey primary key (id)
);

create index user_follow_log_user_created_idx
  on public.user_follow_log (user_id, created_at);

-- One bare time per profile lookup, for the cap of 300 in any rolling hour
-- (spec 0044, AC-16). It never records the name looked up or whose account
-- answered, and `find_profile` deletes the entries older than the window.
create table public.profile_lookup_log (
  id bigint generated always as identity,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint profile_lookup_log_pkey primary key (id)
);

create index profile_lookup_log_user_created_idx
  on public.profile_lookup_log (user_id, created_at);
