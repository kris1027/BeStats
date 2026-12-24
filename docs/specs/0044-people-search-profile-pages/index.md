# 0044. People search and profile pages

**Date**: 2026-12-19
**Status**: In Progress

Scope feature: [S4. People search and profile pages](../../scope/social.md) · GA tier

## Summary

Search gets a fourth segment, People. Type someone's exact username and one row shows up, and tapping it opens their profile. You see what their owner allows: the full view (counts and every library page, with their own scores), the limited view of a private profile, or "No one with that username". The server reads everything through spec 0042's database functions, places library pages with the same rules your own Library uses, and never sends a time. A new hourly cap of 300 lookups per user, enforced in Postgres, limits how fast anyone can guess usernames through the app (its known limit is in *Security model*).

## Requirements

**User stories**:
- As a signed in user, I want to look up a friend by their exact username, so that I can see what they watch, play and rate.
- As a user with a public profile, I want others to see my library with my own scores, so that friends can follow my taste.
- As a user with a private profile, I want strangers to see only my name and follow counts, so that my library stays mine until I approve someone.
- As the owner of BeStats, I want lookups capped per user in the database, so that nobody can sweep usernames through the app to find out who has an account (its known limit is in *Security model*).

**Acceptance criteria**. "Not found" always reads the same: "No one with that username".

Search and lookup:
- **AC-1**: Search's pinned switch reads Shows, Movies, Games, People. People exists on Search only: Home and Library keep three segments and the shared media type never becomes People. On People the search bar placeholder reads "Find people by exact username", Filters and Clear filters are hidden, and the bar keeps the text it had.
- **AC-2**: After the usual debounce (`FILTER_DEBOUNCE_MS`), an exact username in any letter case shows one row: the username, Public or Private, and "You" on your own. A partial name, a name nobody has, an account whose owner has not chosen, and an account that blocked you all read not found. Text that fails core's username shape rules (`usernameSchema`) sends no request and reads not found.
- **AC-3**: Signed out, People shows a sign in panel with a Sign in button, and sends no request.
- **AC-4**: Tapping the row opens `users/[username]` in the current tab's stack. Back returns to Search with the text and segment kept.

Profile page:
- **AC-5**: The full view (your own profile, any public profile, or a private one you follow) shows, top to bottom: a header (username, Public or Private, follower and following counts), a stat strip (movies watched, episodes watched, shows tracked, games finished), and the library: a Shows, Movies, Games switch, that type's page segments in Library's order and names (`libraryPages`, `libraryPageName`), and its cards.
- **AC-6**: Each profile library page holds the same titles, in the same order, with the same page size as that person's own Library page (AGENTS.md section 9). The pages that classify in memory (every show page, Watchlist and Coming soon movies, Want to play and Coming soon games) keep the 500 title ceiling and the capped note; the counted pages (Watched movies, Playing and Finished games) have no ceiling, as on your own Library. Parity means the same IDs in the same order, the same `total`, `capped` and `failedCount`, and the same page and pill per title; your own profile's pages match your Library tab by that measure.
- **AC-7**: A profile card shows the poster (or the missing image placeholder), the title, the pill named for its type and page in *Card faces* below, and only the owner's personal score: a movie or game score, or a show's calculated rating, in the personal rating style, rounded to one decimal for display. No score means no rating on the card. A community rating (TMDB, IGDB) never appears. Tapping opens the title page. The card has no quick action and no long press menu. A card whose catalog read failed shows the existing failed title name and the score, and still opens the title page; a title the catalog no longer has reads "Title unavailable", with no score and no tap.
- **AC-8**: No time or date from the owner's history appears anywhere: no watch date, no Started or Finished month, no "added" time. Only catalog dates (release, air date) show.
- **AC-9**: The limited view (a private profile you may not see) shows the username, Private, the follower and following counts and "This profile is private". When your request is waiting (`my_follow` is `requested`) it also says "Request sent". It shows no stat strip, no library and no follow button.
- **AC-10**: A profile you blocked shows the username and "You blocked this person", and nothing else.
- **AC-11**: Opening a username that is not found (including one renamed since you looked it up) shows the not found state.
- **AC-12**: Every part has its states: a skeleton while loading, an error panel with Retry on failure, "Nothing here yet" on an empty library page, and the missing image placeholder. When the catalog is down, the counted pages built from stored rows (Watched movies, Playing, Finished) still list one card per title, each as a failed card (AC-7), and the pages placed by catalog dates show the catalog error, whether the catalog refuses the read or every title fails on its own. When only some titles fail, the note above the list says how many, with Retry, and an empty page shows that note alone, never "Nothing here yet".
- **AC-13**: When a library read answers not found (the owner went private, removed or blocked you), the app removes every cached library page of that user, looks the profile up again, and shows whatever view it now returns. It never shows an empty library or keeps the old cards.

Lookup cap:
- **AC-14**: `find_profile` is the only way to read a profile: `authenticated` can no longer run `get_profile`. A user's 301st lookup inside any rolling hour is refused with `BS009`, writes nothing, and the route answers 429 `rate_limited`. Lookups that find nothing count too. Two lookups at the same instant may pass the cap by a few (accepted). A caller who goes to the database directly can avoid being counted (accepted, *Security model*).
- **AC-15**: Hitting the cap shows "Too many lookups. Try again in a while." (its own copy in core, not the shared `rate_limited` message) in the People results area, or on the profile screen if a refresh hits it. The typed name stays, the app never shows not found for it, and the app never retries a 429 by itself.
- **AC-16**: The log keeps only who looked something up and when, never the name looked up. A user's rows older than one hour are deleted at their next lookup, and deleting the account deletes its rows. No client role can read or write the log.

Security, privacy and legal:
- **AC-17**: Both new routes need a bearer token, answer `Cache-Control: private, no-store`, and take the viewer from the token only. The library route answers only when `profile_access` gives `self` or `full`, whatever user ID it is sent; every other case is 404 `not_found`. A bad user ID, type, path or page is 400 `invalid_input`; a username that fails the shape rules is 404 `not_found` without a database call. No token is 401.
- **AC-18**: Route logs carry the event and an outcome class only: never the username looked up, the viewed account's ID or the viewer's token.
- **AC-19**: `/privacy` names the hourly limit on profile lookups and its retention (a lookup record is removed at that user's next lookup once it is an hour old, and with the account), and `LEGAL_LAST_UPDATED` moves, in the same PR. `docs/store-privacy-labels.md` stays as it is.
- **AC-20**: pgTAP proves the cap, the minimal log, the cascade, the revoked `get_profile` and `find_profile`'s place in the security sweep. Route tests prove AC-17 and the error mapping.

## Decision

**Chosen option**: Option 1: share the placement, swap the row source.

The profile library pages run through the very loaders that build your own Library, with the rows coming from spec 0042's `profile_*` functions instead of your own tables, so placement, order and the 500 ceiling cannot drift between the two. A new `find_profile` function wraps `get_profile` with an hourly cap logged in a closed table.

**Implementation skills**: `supabase` (`supabase/agent-skills`, `.agents/skills/supabase/`) · `supabase-postgres-best-practices` (`supabase/agent-skills`, `.agents/skills/supabase-postgres-best-practices/`) · `expo-router` (`.agents/skills/expo-router/`) · `tanstack-query` (`.agents/skills/tanstack-query/`) · `react-native-testing` (`.agents/skills/react-native-testing/`) · `vitest` (`.agents/skills/vitest/`)

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

### Data model sketch

No change to existing tables. One new table, one new function, one new error code and one revoked grant.

**`profile_lookup_log`** (one row per allowed lookup):

| Column | Type | Rule |
|---|---|---|
| `id` | `bigint` | `generated always as identity primary key` |
| `user_id` | `uuid` | not null; references `auth.users`, cascade on delete |
| `created_at` | `timestamptz` | not null, default `now()` |

Index `(user_id, created_at)`. RLS enabled and forced, the four owner policies on `user_id` the security sweep asks for, and `revoke all ... from public, anon, authenticated` with no grant back, the same as `user_follow_log`. It never records the name looked up or the account found.

Cardinality: an account has many log rows (1:N).

**`find_profile(p_username text)`**: `volatile`, `security definer`, owned by `postgres`, `search_path = ''`, executable by `authenticated` only. Returns exactly `get_profile`'s columns. Steps, in order:

1. `require_caller()` (raises `42501` with no `auth.uid()`).
2. Delete the caller's log rows with `created_at <= now() - interval '1 hour'`.
3. Count the caller's remaining rows. At 300 or more, raise `BS009` (`lookup_limit_reached`) and stop.
4. Insert one log row.
5. `return query select * from public.get_profile(p_username)`.

No lock (owner's choice): a burst at the same instant may pass 300 by a few.

**`get_profile`**: `revoke execute ... from authenticated`. It stays in place, still owned by `postgres`, and is called only from `find_profile`.

**App error code**: `BS009` `lookup_limit_reached`, continuing 0042's `BS005` to `BS008`.

### Server design

New core contracts in `packages/core/src/api/v1/people.ts`:

- `v1ProfileSchema`: a union on `access`, its four tracking counts and two follow counts taken from S3's `v1ProfileCountsSchema` (spec 0045).
  - `self` and `full`: `userId`, `username`, `access`, `visibility`, `followerCount`, `followingCount`, `myFollow`, `theirFollow`, `moviesWatched`, `episodesWatched`, `showsTracked`, `gamesFinished`.
  - `limited`: the same without the four tracking counts.
  - `blocked_by_you`: `userId`, `username` and `access` only.
- `v1ProfileLibraryQuerySchema`: `type`, `path`, `page`, reusing `v1LibraryQuerySchema`'s fields.
- `v1ProfileLibrarySchema`: the shape of `V1Library` (entries, `total`, `nextPage`, `failedCount`, `capped`), where each entry carries `rating: number | null` (the owner's score, full precision) in place of `user`, and no timestamp field at all.

Shared placement (Option 1): the loaders in `lib/tracking/library-lists.ts` and `lib/tracking/game-library.ts` read rows through a row source instead of calling the tables themselves:

- **Owner source**: today's table reads on the bearer client (RLS), unchanged in behaviour.
- **Profile source**: the `profile_movies`, `profile_shows` and `profile_games` RPCs for a given user ID, read in pages of 1000 ordered by the position column (0042, Key invariants, Long lists), with rows parsed by Zod (the type generator marks function columns never null).

What the seam changes, exactly:

- **Shows**: `readWatchedRegular` is replaced, on the profile source, by a one key watched set per show (Value sourcing). The show comparators that `Date.parse` `tracked_at` and `last_watched_at` (`library-lists.ts`, around `compareDates`) take a sort key from the source instead: the owner source keeps its timestamps, the profile source gives `activity_position` (ceiling and Up next), `tracked_position` (Upcoming tiebreak) and `watched_position` (Watched), compared ascending.
- **Planned movies, Want to play and Coming soon games**: the profile source filters `state = planned` or `status = want_to_play` on the RPC through PostgREST, ordered by `list_position`, `limit(501)`, as the owner reads do today.
- **Watched movies, Playing, Finished**: the profile source filters `state` or `status` on the RPC, orders by `list_position` and reads one page with `.range()` and an exact count, as `readCountedPage` does today. No ceiling.
- **Ratings**: the profile path skips `readTitles` (the viewer's own state is not wanted). Each entry's `rating` comes from the profile rows: the movie or game `rating`, or, for a show, per season `{ mean: rating_sum / rating_count, ratedEpisodes: rating_count }` into core's `showRating`, whose `mean` is the rating (null with no rated season). This equals the owner's number, because the owner path also counts every rated episode whatever its air or watched state.

`readLibraryPage` in `lib/api/v1/library.ts` gains a sibling, `readProfileLibraryPage`, which runs the same placement with the profile source. Show seasons stay on the server: the app gets only the page, the pill and the rating.

The profile entry's `card` drops every field the owner card draws from user state or the community: `startedAt`, `finishedAt`, `tmdbRating` and `communityRating` are absent from `v1ProfileLibrarySchema`, not null.

### Card faces

| Type | Page | Pill | Rating badge |
|---|---|---|---|
| Movie | Watchlist | none | their score, else none |
| Movie | Coming soon | release date (`releasePillText`) | their score, else none |
| Movie | Watched | none | their score, else none |
| Show | Up next | next episode code (`upcomingEpisodePill` words, as the owner card) | their show rating, else none |
| Show | Upcoming | air date, or Date TBA (as the owner card) | their show rating, else none |
| Show | Watched | none | their show rating, else none |
| Game | Coming soon | release date | their score, else none |
| Game | Want to play, Playing, Finished | none | their score, else none |

Shows the owner stopped tracking are on no page, as in their own Library; their watched episodes still count in "episodes watched".

A `BS005` from any profile RPC ends the request as 404 `not_found`, never an empty page.

### Mobile design

- **Route**: `apps/mobile/src/app/(tabs)/(index,search,library,account)/users/[username].tsx`, beside `movies/[id]`. Not a deep link target.
- **Feature folder**: `apps/mobile/src/features/people/`, which S3 creates with its `AGENTS.md`, `profile-header.tsx` and `profile-stat-strip.tsx` (spec 0045). S4 adds `people.ts` (query keys and fetchers), `people-results.tsx` (the People segment body), `profile-screen.tsx`, `profile-library.tsx`, `profile-card-view.ts`.
- **Segment**: Search holds a local `SearchSegment = LibraryType | "people"`. `MediaSwitch` takes an optional options list; Search passes `MEDIA_OPTIONS` plus People. Choosing People sets only Search's local state; choosing a media type clears it and calls `useMediaType`'s setter as today. The one native search bar keeps one text for every segment.
- **Queries**: `peopleKeys` live under `PRIVATE_QUERY_ROOT`, so sign out clears them. The profile key is the lower cased username. A lookup's answer seeds the profile screen's query, so opening the row costs no second lookup: on the profile screen a cached answer never goes stale, however long the row waited for the tap. The search row keeps the app's 60 second `staleTime`, so typing the same name again later is a new lookup. The lookup and profile queries never retry a 429 (`rate_limited`); other errors keep the app's retry rule. The profile screen fetches it again only on pull to refresh, on Retry, and on access lost (AC-13). On your own profile, a tracking write also reloads the library pages and the counts, the counts through `GET /me/profile/summary`, so neither costs a lookup. Library pages use an infinite query keyed by user ID, type and path, with the app's defaults.
- **Navigation**: the row opens `users/[username]` with the canonical username from the server's answer, never the typed text.
- **Copy**: the cap message, "Nothing here yet", "This profile is private", "Request sent", "You blocked this person", "Title unavailable" and "No one with that username" live in `packages/core` beside `libraryCopy`.
- **Layout**: built from the existing UI (owner's choice): the header and stat strip are S3's `features/people/profile-header.tsx` and `profile-stat-strip.tsx` (spec 0045, built first; the strip with `surface` on, since this page has no grouped section around it), and the switch and page segments reuse Library's. Each card reuses the library card's drawing with `profile-card-view.ts` producing the face: no action button, no menu. As a screen with no precedent, its layout is approved in the `/develop` plan (AGENTS.md section 3).

### API surface

| Endpoint | Method | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|---|
| `/api/v1/profiles/{username}` | GET | `username`: path, core shape rules | `V1Profile` (union on `access`) | bearer | 401 `unauthenticated`, 404 `not_found` (0 rows, or a bad shape), 429 `rate_limited` (`BS009`), 500 `internal` |
| `/api/v1/profiles/{userId}/library` | GET | `userId`: uuid path; `type`, `path`, `page`: query | `V1ProfileLibrary` | bearer | 400 `invalid_input`, 401, 404 `not_found` (`BS005`, or a type and path pair `libraryPageAt` rejects), 502 `catalog_unavailable` (date placed pages), 500 |

Both are wrapped in `withV1`, answer `private, no-store`, and need no new `MIN_APP_VERSION` (additive).

### Value sourcing

| Action | Value produced / displayed | Source |
|---|---|---|
| every route | the viewer | the verified bearer token (`withV1`), never a param |
| People row | username, Public or Private, "You" | `find_profile` row: `username`, `visibility`, `access = self` |
| People row | not found | 0 rows from `find_profile`, or a text failing `usernameSchema` (no request) |
| People and profile | cap message | 429 `rate_limited` from `BS009` |
| `find_profile` | the hourly count | the caller's `profile_lookup_log` rows newer than `now() - interval '1 hour'`, after older ones are deleted |
| header | username, visibility, follower and following counts | `get_profile` via `find_profile` (0042) |
| header (limited) | "Request sent" | `my_follow = requested` |
| stat strip | movies watched, episodes watched, shows tracked, games finished | `get_profile`'s four counts (0042: specials excluded, untracked shows included) |
| library route | access check | `BS005` from `profile_movies`, `profile_shows` or `profile_games` (`require_library_access`) |
| library route | page key | `libraryPageAt(path, type)`, as `/me/library` |
| movie pages | Watchlist or Coming soon | `profile_movies` rows with `state = planned`, placed by the existing movie loader from the TMDB release date and today (UTC) |
| movie pages | Watched list and order | `profile_movies` rows with `state = watched`, by `list_position` |
| movie card | rating | `profile_movies.rating` |
| show pages | page of each show (Up next, Upcoming, Watched) and the Up next episode | core's `classifyShow(details, watched, today)`, where `watched` holds one `episodeKey`: the `furthest_episode` of the highest season whose `watched_count` is above 0, or an empty set (0042, Value sourcing) |
| show pages | order and the 500 ceiling | `activity_position` (Up next and the ceiling), `tracked_position` (Upcoming tiebreak), `watched_position` (Watched) |
| show card | rating | per season `{ mean: rating_sum / rating_count, ratedEpisodes: rating_count }` into core's `showRating`, whose `mean` is the rating; null when no season is rated |
| every card | pill | *Card faces* table, from the page and the catalog read |
| failed card | name | the existing failed title name the owner card uses, with the owner's rating |
| missing card | name | "Title unavailable" (new core copy) |
| game pages | page of each game | `profile_games.status` plus the release gate the owner loader applies (Coming soon for a Want to play game not out yet) |
| game pages | order | `profile_games.list_position` within the status |
| game card | rating | `profile_games.rating` |
| every card | poster, title, release date, air date | the catalog read the owner loader already makes (TMDB, IGDB) |
| every card | community rating | not shown (owner's choice) |
| game card | Started or Finished month | not shown: no timestamp reaches the server's profile path (AC-8) |
| library page | `capped` note | more than 500 rows from the profile source, as `capRows`, on the in memory pages only (AC-6) |
| empty page copy | "Nothing here yet" | new copy in `packages/core` beside `libraryCopy` |

### Key invariants

- No response of either route carries a time or date from the owner's history. The profile source never reads one; only catalog dates reach a card.
- One placement code path serves both your Library and a profile's library.
- `find_profile` is the only executable path to `get_profile` for `authenticated`.
- A refused lookup writes no log row, so the cap clears by itself within an hour of the last allowed lookup.
- The app never guesses access: it shows the view the latest `find_profile` row names, and a library `not_found` always triggers a fresh lookup (AC-13).
- Library reads page through the profile RPCs until a short page, so `max_rows` (1000) never silently shortens a library.

### Security model

- Signed in users only, inside the app only. `anon` can run neither function and reach neither route.
- Compliance scope: GDPR. Viewing history and ratings are personal data shown only as their owner chose (spec 0042, 0043). The lookup log is personal data kept for abuse control for one hour, named in `/privacy`.
- A user ID in the library URL grants nothing: every RPC checks access again. IDs are only handed to people who may see the profile.
- Accepted limits: `username_available` still answers whether a name is taken (0042). A burst can pass the cap by a few. A lookup the cap refuses still costs one database round trip.
- Accepted limit, the cap stops the app and ordinary callers, not a determined one (owner, 2026-12-24, after the code review): a signed in user who calls the database API directly can avoid being counted. This reveals only whether a profile with that name is visible to the caller, a little more than `username_available` already answers with no cap. No way to read a whole profile uncounted was found. Closing it means keeping a digest of the name for a short time, against AC-16.
- `find_profile` joins the security sweep's named exceptions by exact signature, and 140's no time or date check covers its return columns.

### Configuration required

None. No new environment variable, service or dependency.

### Critical test scenarios

- Happy path: A looks up public B in any case, opens the row, sees counts and B's Watched movies with B's scores and no community rating, verifies **AC-2**, **AC-4**, **AC-5**, **AC-7**.
- Parity: for every type and page, A's own profile library pages give the same IDs in the same order, the same `total`, `capped` and `failedCount`, the same page and pill, and the same show rating as A's `/me/library` pages, verifies **AC-6**, **AC-7**.
- Retry: a 429 on the lookup is shown once and never retried by the query client, verifies **AC-15**.
- Access matrix through the routes: stranger on private, pending sender, approved follower, blocked and blocker, not chosen, each against both routes, verifies **AC-9**, **AC-10**, **AC-11**, **AC-17**.
- Access lost: B goes private between two library pages; the second answers 404 and the app shows the limited view, verifies **AC-13**.
- Cap: with 300 log rows inside the hour, the next lookup is 429 and writes no row; with one row older than an hour it succeeds and the old row is gone, verifies **AC-14**, **AC-16**.
- Direct access: `authenticated` running `get_profile` is refused with `42501`, and reading or writing `profile_lookup_log` is refused, verifies **AC-14**, **AC-16**.
- No times: a recursive scan of both routes' JSON finds no ISO date or time field drawn from user state, verifies **AC-8**.
- Catalog down: Watched movies and Finished games still list titles, Up next answers 502, verifies **AC-12**.

## Build plan

Ordered for the Tracer Bullet approach: the thinnest thread (look up a name, see the header) runs end to end first through Postgres, the route and the app, then the library thickens it. The schema ships as **one migration**, written by hand from `supabase/schemas/` as in 0042.

1. Add `profile_lookup_log`, `find_profile`, `BS009` and the `get_profile` revoke in `supabase/schemas/` and one migration. Write pgTAP suite `270-profile-lookup` (S3 takes `260`) (cap, refused lookup writes nothing, old rows deleted, cascade, revoke) and extend 010, 020, 030, 140 and 200 for the new table and function. Regenerate types with `pnpm db:types`. Satisfies **AC-14**, **AC-16**, **AC-20**.
2. Add `people.ts` contracts in core and `GET /api/v1/profiles/[username]` with Zod parsing of the RPC row, the `BS009` to `rate_limited` mapping and outcome only logs, plus route tests. Satisfies **AC-2**, **AC-14**, **AC-17**, **AC-18**, **AC-20**.
3. Add the People segment, the lookup row, the signed out panel and the cap panel in Search; run end to end on the simulator. Satisfies **AC-1**, **AC-2**, **AC-3**, **AC-4**, **AC-15**.
4. Add the profile route and screen: header, stat strip, the limited, blocked and not found views, seeded from the lookup's cache. Satisfies **AC-5**, **AC-9**, **AC-10**, **AC-11**, **AC-12**.
5. Introduce the row source in the library loaders (the comparator swap and the `readWatchedRegular` replacement, *Server design*), keeping `/me/library` byte for byte the same (its tests stay green), then add the profile source, `readProfileLibraryPage` and `GET /api/v1/profiles/[userId]/library`, with route tests for access, parity and no times. Satisfies **AC-6**, **AC-7**, **AC-8**, **AC-12**, **AC-17**, **AC-20**.
6. Add the profile library in the app: switch, page segments, `profile-card-view.ts`, empty, loading, error and catalog down states, and the access lost refetch. Make S3's Account card open `users/[your username]` (a button with a chevron, 44pt). Satisfies **AC-5**, **AC-6**, **AC-7**, **AC-8**, **AC-12**, **AC-13**.
7. Update `/privacy` (the hourly lookup limit and its one hour retention) and `LEGAL_LAST_UPDATED`. Satisfies **AC-19**.
8. Write `features/people/AGENTS.md`, and add the new function, table and routes to `supabase/AGENTS.md` and `app/AGENTS.md`. Run section 13's checks, and push the migration to production before merging, once the owner approves (`docs/deploy.md`). Satisfies **AC-14**, **AC-20**.

## Consequences

**Positive**:
- A profile's pages can never place a title differently from its owner's own Library.
- Lookups are capped in the database, so calling the RPC directly meets the same cap, except for the accepted limit in *Security model*.
- S5 and S6 add their buttons to a screen and routes that already exist.

**Negative / tradeoffs**:
- The library loaders gain a row source seam, a refactor of working code that needs its existing tests to hold it in place.
- A profile's date placed pages cost catalog reads for someone else's titles, cold for a viewer, the same 500 title load as a heavy owner's Library.
- Opening, refreshing and retrying a profile all count toward the cap.
- One more `security definer` function and one more closed table to keep in the sweep.
- A renamed account's profile reads not found to anyone holding the old name.

**Neutral**:
- `get_profile` is no longer reachable from a client. Nothing calls it today.
- No `MIN_APP_VERSION` change: both routes are new.

## Follow-up

- [ ] S5: add Follow, Requested and Unfollow to the header, map `BS006` to `BS008` to `/api/v1` errors, and read the owner lists in pages.
- [ ] S6: add Unblock to the blocked view.
- [ ] Watch the cap in production logs (the `rate_limited` outcome class). Raise or lower 300 if real use hits it. If sweeping ever shows up, revisit the accepted limit (*Security model*) with `/architect`.
