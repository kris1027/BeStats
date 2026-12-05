import { z } from "zod";

import { canHoldScore } from "./game-intent";
import { GAME_STATUSES } from "./types";

/**
 * The input rules every movie tracking action applies before any Supabase or
 * TMDB call (spec 0007, AC-13).
 *
 * The same bounds live in Postgres as `CHECK` constraints (spec 0001), so a
 * value that slipped past these would still be refused there. Checking here as
 * well is what lets a malformed call fail as `invalid_input` without costing a
 * TMDB request or a round trip to the database.
 */

/** The largest id Postgres's `integer` holds, matching `lib/catalog/ids.ts`. */
const MAX_TMDB_ID = 2147483647;

export const movieIdSchema = z.number().int().min(1).max(MAX_TMDB_ID);

export const ratingSchema = z.number().int().min(1).max(10);

export const watchlistInputSchema = z.object({
  movieId: movieIdSchema,
  inWatchlist: z.boolean(),
});

export const watchedInputSchema = z.object({
  movieId: movieIdSchema,
  watched: z.boolean(),
});

export const ratingInputSchema = z.object({
  movieId: movieIdSchema,
  rating: ratingSchema.nullable(),
});

/** Undo on the watchlist page takes nothing but the movie (spec 0008). */
export const restoreWatchlistInputSchema = z.object({
  movieId: movieIdSchema,
});

/**
 * A watched Undo carries the watched time and the score the write removed. The
 * time must be a full ISO timestamp with an offset, as PostgREST returned it,
 * so nothing is guessed about the time zone. `restore_movie_watched` still
 * bounds it to the past (spec 0008, AC-7), and the table bounds the score
 * (prompts/movie-plan-watched-exclusive.md at v0.0.105).
 */
export const restoreWatchedInputSchema = z.object({
  movieId: movieIdSchema,
  watchedAt: z.iso.datetime({ offset: true }),
  rating: ratingSchema.nullable(),
});

/** A TMDB show or episode id: the same bounds as a movie id. */
export const tmdbIdSchema = movieIdSchema;

/** A season number as Postgres's `smallint` holds it; 0 is Specials. */
export const seasonNumberSchema = z.number().int().min(0).max(32767);

/**
 * A list of episode ids for a season write. The bound matches the guard in
 * the season functions (spec 0011, AC-15), so an oversized list fails here
 * before costing a request.
 */
export const episodeIdListSchema = z.array(tmdbIdSchema).min(1).max(1000);

export const episodeWatchedInputSchema = z.object({
  showId: tmdbIdSchema,
  seasonNumber: seasonNumberSchema,
  episodeId: tmdbIdSchema,
  watched: z.boolean(),
});

/**
 * Undo on an Up Next card carries the `watched_at` its mark stored, a full
 * ISO timestamp with an offset as PostgREST returned it (spec 0014, AC-9).
 * It only narrows the update, so a forged value can match nothing.
 */
export const episodeMarkUndoInputSchema = z.object({
  showId: tmdbIdSchema,
  episodeId: tmdbIdSchema,
  markedAt: z.iso.datetime({ offset: true }),
});

export const episodeRatingInputSchema = z.object({
  showId: tmdbIdSchema,
  seasonNumber: seasonNumberSchema,
  episodeId: tmdbIdSchema,
  rating: ratingSchema.nullable(),
});

/**
 * Marking a season takes its episodes from TMDB, so only unmarking needs the
 * ids the page rendered (spec 0011, API surface).
 */
export const seasonWatchedInputSchema = z.discriminatedUnion("watched", [
  z.object({
    showId: tmdbIdSchema,
    seasonNumber: seasonNumberSchema,
    watched: z.literal(true),
  }),
  z.object({
    showId: tmdbIdSchema,
    seasonNumber: seasonNumberSchema,
    watched: z.literal(false),
    episodeIds: episodeIdListSchema,
  }),
]);

/**
 * A date to put back. As on the watched page, a full ISO timestamp with an
 * offset, and never in the future; `restore_episodes_watched` applies the same
 * bound again (spec 0011, AC-11, AC-15).
 */
const restoreEntrySchema = z.object({
  episodeId: tmdbIdSchema,
  watchedAt: z.iso
    .datetime({ offset: true })
    .refine((value) => Date.parse(value) <= Date.now()),
});

export const seasonUndoInputSchema = z.object({
  showId: tmdbIdSchema,
  undo: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("unmark"), episodeIds: episodeIdListSchema }),
    z.object({
      kind: z.literal("restore"),
      entries: z.array(restoreEntrySchema).min(1).max(1000),
    }),
  ]),
});

/** Tracking a show (spec 0020, AC-2, AC-6): the show alone. */
export const trackShowInputSchema = z.object({ showId: tmdbIdSchema });

/** Stop tracking (spec 0020, AC-3, AC-4): the show alone, idempotent. */
export const untrackShowInputSchema = z.object({ showId: tmdbIdSchema });

/** A time the client carries back for an Undo: full ISO, never in the future. */
const pastInstantSchema = z.iso
  .datetime({ offset: true })
  .refine((value) => Date.parse(value) <= Date.now());

/**
 * The Undo of Stop tracking (spec 0020, AC-3): the `tracked_at` that
 * `untrack_show` reported. `restore_show_tracking` applies the bound again.
 */
export const restoreShowTrackingInputSchema = z.object({
  showId: tmdbIdSchema,
  undo: z.object({ trackedAt: pastInstantSchema }),
});

/** An IGDB game id: the bounds `parseGameId` applies (spec 0026). */
export const gameIdSchema = movieIdSchema;

/** The three statuses, set by hand (`AGENTS.md` "Games"). */
export const gameStatusSchema = z.enum(GAME_STATUSES);

/** `setGameStatus`: a target status, never a toggle (spec 0026, AC-3). */
export const gameStatusInputSchema = z.object({
  gameId: gameIdSchema,
  status: gameStatusSchema,
});

/** `setGameRating`: a score from 1 to 10, or null to clear it (AC-6). */
export const gameRatingInputSchema = z.object({
  gameId: gameIdSchema,
  rating: ratingSchema.nullable(),
});

/** `removeGame`: only the id, since removal works from any status (AC-4). */
export const removeGameInputSchema = z.object({ gameId: gameIdSchema });

const instantSchema = z.iso.datetime({ offset: true });

/**
 * What a game Undo puts back (spec 0026, API surface). The dates are full ISO
 * timestamps with an offset, as PostgREST returned them, and the refinement
 * refuses the shapes the table's checks would (Playing with no start,
 * Finished with no finish, a score on Want to play) as `invalid_input`
 * before a round trip. The restores bound every date to the past again.
 */
export const gameRestoreStateSchema = z
  .object({
    status: gameStatusSchema,
    rating: ratingSchema.nullable(),
    addedAt: instantSchema,
    startedAt: instantSchema.nullable(),
    finishedAt: instantSchema.nullable(),
  })
  .refine(
    (state) =>
      (state.status !== "playing" || state.startedAt !== null) &&
      (state.status !== "finished" || state.finishedAt !== null) &&
      (canHoldScore(state.status) || state.rating === null),
  );

/** `restoreGameStatus`: the state `setGameStatus` returned as its Undo (AC-5). */
export const restoreGameStatusInputSchema = z.object({
  gameId: gameIdSchema,
  previous: gameRestoreStateSchema,
});

/** `restoreRemovedGame`: the row `removeGame` returned, and when (AC-4). */
export const restoreRemovedGameInputSchema = z.object({
  gameId: gameIdSchema,
  previous: gameRestoreStateSchema,
  removedAt: instantSchema,
});
