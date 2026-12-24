# lib/tracking

The signed in user's state for movies, episodes, shows and games: the commands and library reads behind `/api/v1/me/*`, and the rules below. Root `AGENTS.md` sections 7 and 9 hold the summary; this file holds the detail. Governed by specs 0007, 0011, 0020 and 0026 to 0027 in `docs/specs/`.

The pure half (`episode-intent.ts`, `game-intent.ts`, `ids-key.ts`, `intent.ts`, `messages.ts`, `schemas.ts`, `types.ts`) and the TV rules (`tv/*`: air status, progress, ratings, season watch, library placement) live in `packages/core/src/` since spec 0034, imported as `@bestats/core/...`; the reads and writes that need a session stay here. The rules below govern both.

## Commands (behind `/api/v1`)

- A write the app also needs splits into a command in `commands/` (spec 0033, child 0035): `(deps: TrackingDeps, parsedInput) => result`, where `TrackingDeps` is `{ userId, getClient }`. A command never reads cookies, headers or the session and never calls `refresh()`; it runs the catalog check, the release gate and the write through `runTrackingCommand` in `commands/run.ts`.
- The v1 route parses the input through `withV1` and runs the command with the bearer user (`bearerDeps`). The web Server Actions and `withCookieSession` went with the old pages (spec 0038).
- `getClient` is a function so a catalog refusal opens no database client; tests assert it.
- Split so far: every movie command in `commands/movie-writes.ts` (helpers in `movie.ts`), every episode, season and show tracking command in `commands/show-writes.ts`, every game command in `commands/game-writes.ts`, and the `readTitles` read behind `/me/titles` (movies, shows with progress, per season progress from core's `seasonProgress` (aired regular episodes; season 0 only as a watched count) and calculated ratings, games). Show commands open the client before their TMDB check, as the show actions always did.

## Movies

- A row is planned or watched, never both: marking it watched removes the plan, and planning a watched movie removes its watch mark and score, with Undo.
- A score needs a watch mark: removing the mark removes the score, with Undo; an unwatched movie cannot be scored; a watched movie may have no score.
- Release gate: watched and scored only from the TMDB release date (UTC day). Before it, or with no date, a movie can only be planned. Marks and scores stored earlier stay and stay removable.

## Episodes and seasons

- Watched mark and rating are independent; unmarking an episode keeps its rating. Scoring an unwatched episode marks it watched in the same write (`rate_episode`, AC-6), and clearing a score leaves the mark.
- Marking a season watched marks only regular episodes that have aired, is idempotent, and preserves ratings. Episodes that air later arrive unwatched.
- Specials (season 0) can be marked and rated but count toward no progress, page placement or show rating.

## Show tracking

- A show is tracked while its `user_show_state` row exists; that row holds only `tracked_at`. Tracking is the only hand set choice: there is no Pause, Drop or hold (removed 2026-10-10). The show page control is a Plan to watch / Tracking toggle.
- Marking a regular episode or a season watched tracks an untracked show.
- Stop tracking deletes the row and keeps every mark and rating, with an Undo that restores its old place. It is idempotent: a show another tab already stopped is a quiet success with no Undo.

## Library placement

Placement is worked out per request and never stored. No page writes when it loads (spec 0020, AC-21).

- **Shows** (pure classifier `packages/core/src/tv/library-page.ts`): Up next when an aired regular episode comes after the furthest one watched, offering the first of them with Mark watched (earlier gaps are never offered). Upcoming when caught up with a next regular episode dated after today, or when nothing is watched and nothing is dated (Date TBA). Watched when caught up with nothing dated, labelled Finished if TMDB says Ended or Canceled, otherwise Caught up. Aired episodes come from the show details read: `last_episode_to_air`, plus a `next_episode_to_air` dated on or before today. The library tab and `readTitles` (a show's `place` on `/me/titles`) both build the watched set with core's `watchedRegularKeys` and place the show with `classifyShow`, so a catalog card and a library card never disagree.
- **Movies** (`packages/core/src/catalog/movie-page.ts`): a planned movie is on Watchlist from its release day and on Coming soon before it or with no date; a watched movie is on Watched.
- **Games**: the stored status picks the page; Want to play splits by release date (`isGameReleased`) into Want to play and Coming soon, a view and not a status.

## Reads

Library tabs (`library-lists.ts`): a shows or movies tab classifies every tracked show or planned unwatched movie, at most 500 per media type, from one cached TMDB details read per title. Titles that fail on their own are counted in `failedCount`; when every one fails the tab is `tmdb_failed` (502), never an empty page. Games (`game-library.ts`): Playing and Finished read one counted `user_game_state` page of 24 plus one `getGamesByIds` batch, with no 500 limit; Want to play and Coming soon read up to 500 Want to play rows and one batch, split and paged in memory (`getWantToPlayTab`).

Every library read takes a `getClient` input and never makes its own client: `/api/v1/me/library` (`lib/api/v1/library.ts`, `readLibraryPage`) passes the bearer one, so the queries run under RLS (spec 0035).

Another person's library (spec 0044): reading rows and placing them are separate steps, so both libraries share one placement. `placeShowTab` and `placeMovieTab` (`library-lists.ts`) and `placeWantToPlay` (`game-library.ts`) take rows from either source: the owner's own tables, or `profile-source.ts`, which reads the `profile_*` functions and gets positions in place of times. `lib/api/v1/profile-library.ts` (`readProfileLibraryPage`) builds the answer; `lib/api/v1/library-page.ts` holds what it shares with `library.ts` (which placer a page goes to, the notes and the paging). Change placement or order only in the shared step, never in one source. A refused read is `not_found`, never an empty page, and an entry never carries the caller's own state, a community rating or a time.

## Games

- Statuses Want to play, Playing, Finished, set by hand, one row per user and game, any status to any other in one click. Removing deletes the row, with Undo (the restore route). Nothing derives from progress; there is no Dropped or Paused.
- Release gate: before the UTC day of IGDB `first_release_date`, a game can only be Want to play; Playing, Finished and rating are disabled with a "Releases {date}" or "TBA" hint, and the command checks it too.
- Ratings: 1 to 10, only on Playing or Finished. Moving back to Want to play clears the score, with Undo restoring status, score and timestamps; Playing to Finished and back keeps it.
- Timestamps: added, started (the first time Playing), finished (every time Finished). Want to play sorts by added, Playing by started, Finished by finished.
- Not tracked: platform, hours played, 100% completion.
- A hidden game (IGDB reclassified it) stays listed and removable through reads by ID; the game page answers it with a soft 404.
