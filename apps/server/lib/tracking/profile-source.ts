import "server-only";

import {
  LIBRARY_CLASSIFY_LIMIT,
  type LibraryList,
  type LibraryPageKey,
} from "@bestats/core/catalog/library-list";
import { ratingSchema } from "@bestats/core/tracking/schemas";
import { type EpisodeKey, episodeKey } from "@bestats/core/tv/library-page";
import { type SeasonRatingResult, showRating } from "@bestats/core/tv/ratings";
import { z } from "zod";

import { GAME_LIBRARY_TABS } from "./game-library";
import {
  capRows,
  type LibraryClient,
  listReadFailed,
  type PlannedMovieRow,
  readCounted,
  type ShowRows,
} from "./library-lists";

/**
 * Another person's library rows (spec 0044, Server design): the same rows the
 * owner's reads in `library-lists.ts` and `game-library.ts` give, but through
 * the `profile_*` functions, which check this caller's access on every call and
 * return positions in place of times (AGENTS.md section 11). Placement then
 * runs on the shared code, so a profile page and its owner's own page hold the
 * same titles in the same order.
 *
 * The type generator marks every column of a function never null and types
 * `seasons` as any JSON, so every row is parsed. A row that does not fit fails
 * the page rather than being dropped, which would show a shorter library as if
 * it were whole.
 */

/** `require_library_access` refused: the caller may not see this library. */
const NOT_FOUND = "BS005";

/**
 * Why there are no rows. `not_found` stays apart from `failed`, since the app
 * answers it by looking the profile up again, never with an empty page (AC-13).
 */
export type ProfileReadFailure = { kind: "failed" } | { kind: "not_found" };

/** Rows with each title's score, by the title's ID; absent reads as none. */
type Rated<T> = T & { ratings: ReadonlyMap<number, number> };

/** What a profile read needs: whose library, and the caller's own client. */
export type ProfileOwner = {
  /** The person looked at. It grants nothing; the functions check access. */
  ownerId: string;
  getClient: LibraryClient;
};

const id = z.number().int().positive();
const score = ratingSchema.nullable();
const count = z.number().int().nonnegative();

const showRowSchema = z.object({
  show_id: id,
  tracked_position: z.number(),
  watched_position: z.number(),
  seasons: z.array(
    z.object({
      season_number: z.number().int().min(1),
      watched_count: count,
      furthest_episode: z.number().int().min(1).nullable(),
      rating_sum: count,
      rating_count: count,
    }),
  ),
});

type SeasonSummaryRow = z.infer<typeof showRowSchema>["seasons"][number];

const movieRowSchema = z.object({ movie_id: id, rating: score });
const gameRowSchema = z.object({ game_id: id, rating: score });

/** One more row than the ceiling, so `capRows` can say there were more. */
const CLASSIFY_ROWS = LIBRARY_CLASSIFY_LIMIT + 1;

/** A refused or failed read; only a real failure is logged. */
function failure(code: string | null | undefined): ProfileReadFailure {
  return code === NOT_FOUND ? { kind: "not_found" } : listReadFailed();
}

/**
 * Up to 500 of a person's tracked shows, last activity first, ready for
 * `placeShowTab`, with each one's calculated rating.
 */
export async function readProfileShows({
  ownerId,
  getClient,
}: ProfileOwner): Promise<
  ({ kind: "ok" } & Rated<ShowRows>) | ProfileReadFailure
> {
  try {
    const supabase = await getClient();
    const { data, error } = await supabase
      .rpc("profile_shows", { p_user_id: ownerId })
      .order("activity_position", { ascending: true })
      .limit(CLASSIFY_ROWS);
    if (error) return failure(error.code);

    const { rows, capped } = capRows(z.array(showRowSchema).parse(data));
    return {
      kind: "ok",
      rows: rows.map((row) => ({
        id: row.show_id,
        trackedOrder: row.tracked_position,
        watchedOrder: row.watched_position,
      })),
      capped,
      watched: new Map(
        rows.map((row) => [row.show_id, furthestWatched(row.seasons)]),
      ),
      ratings: ratingsById(
        rows.map((row) => [row.show_id, ratingOf(row.seasons)]),
      ),
    };
  } catch {
    return listReadFailed();
  }
}

/**
 * The one episode `classifyShow` measures from, the furthest watched regular
 * one, as the watched set it takes; empty when nothing is watched (spec 0042,
 * Value sourcing). Specials never reach these rows.
 */
function furthestWatched(
  seasons: readonly SeasonSummaryRow[],
): Set<EpisodeKey> {
  let furthest: SeasonSummaryRow | null = null;
  for (const season of seasons) {
    if (season.watched_count === 0) continue;
    if (furthest === null || season.season_number > furthest.season_number) {
      furthest = season;
    }
  }
  if (furthest === null || furthest.furthest_episode === null) return new Set();
  return new Set([
    episodeKey(furthest.season_number, furthest.furthest_episode),
  ]);
}

/**
 * A show's rating by core's rule, each season's mean worked out here from its
 * sum and count so nothing is rounded on the way (AGENTS.md section 9).
 */
function ratingOf(seasons: readonly SeasonSummaryRow[]): number | null {
  const rated = new Map<number, SeasonRatingResult>();
  for (const season of seasons) {
    if (season.rating_count === 0) continue;
    rated.set(season.season_number, {
      mean: season.rating_sum / season.rating_count,
      ratedEpisodes: season.rating_count,
    });
  }
  return showRating(rated).mean;
}

function ratingsById(
  rows: readonly (readonly [number, number | null])[],
): Map<number, number> {
  return new Map(
    rows.flatMap(([title, rating]) =>
      rating === null ? [] : [[title, rating] as const],
    ),
  );
}

/** Up to 500 planned movies in plan order, ready for `placeMovieTab`. */
export async function readProfilePlannedMovies({
  ownerId,
  getClient,
}: ProfileOwner): Promise<
  | ({ kind: "ok" } & Rated<{ rows: PlannedMovieRow[]; capped: boolean }>)
  | ProfileReadFailure
> {
  try {
    const supabase = await getClient();
    const { data, error } = await supabase
      .rpc("profile_movies", { p_user_id: ownerId })
      .eq("state", "planned")
      .order("list_position", { ascending: true })
      .limit(CLASSIFY_ROWS);
    if (error) return failure(error.code);

    const { rows, capped } = capRows(z.array(movieRowSchema).parse(data));
    return {
      kind: "ok",
      rows: rows.map((row) => ({ id: row.movie_id })),
      capped,
      ratings: ratingsById(rows.map((row) => [row.movie_id, row.rating])),
    };
  } catch {
    return listReadFailed();
  }
}

/** One stored title on a counted page, with its owner's score. */
export type ProfileTitleRow = { id: number; rating: number | null };

/** One counted page: no ceiling, as on the owner's own Library (AC-6). */
type ProfileCountedPage =
  | { kind: "ok"; rows: ProfileTitleRow[]; total: number }
  | ProfileReadFailure;

/** One page of a person's watched movies, most recent first. */
export async function readProfileWatchedMovies(
  { ownerId, getClient }: ProfileOwner,
  page: number,
): Promise<ProfileCountedPage> {
  const result = await readCounted({
    page,
    getClient,
    read: (supabase, from, to) =>
      supabase
        .rpc("profile_movies", { p_user_id: ownerId }, { count: "exact" })
        .eq("state", "watched")
        .order("list_position", { ascending: true })
        .range(from, to),
    count: (supabase) =>
      supabase
        .rpc("profile_movies", { p_user_id: ownerId }, { count: "exact" })
        .eq("state", "watched")
        .limit(1),
    map: (rows) =>
      z
        .array(movieRowSchema)
        .parse(rows)
        .map((row) => ({ id: row.movie_id, rating: row.rating })),
  });
  return result.kind === "failed" ? failure(result.code) : result;
}

/**
 * One page of a person's Playing or Finished games, in the owner's order. Its
 * count is a one row page, not a head request, which would put the owner's ID
 * in a URL.
 */
export async function readProfileGames(
  { ownerId, getClient }: ProfileOwner,
  tab: Exclude<LibraryList, "watchlist">,
  page: number,
): Promise<ProfileCountedPage> {
  const { status } = GAME_LIBRARY_TABS[tab];
  const result = await readCounted({
    page,
    getClient,
    read: (supabase, from, to) =>
      supabase
        .rpc("profile_games", { p_user_id: ownerId }, { count: "exact" })
        .eq("status", status)
        .order("list_position", { ascending: true })
        .range(from, to),
    count: (supabase) =>
      supabase
        .rpc("profile_games", { p_user_id: ownerId }, { count: "exact" })
        .eq("status", status)
        .limit(1),
    map: (rows) =>
      z
        .array(gameRowSchema)
        .parse(rows)
        .map((row) => ({ id: row.game_id, rating: row.rating })),
  });
  return result.kind === "failed" ? failure(result.code) : result;
}

/** Up to 500 Want to play games, newest added first, for `placeWantToPlay`. */
export async function readProfileWantToPlay({
  ownerId,
  getClient,
}: ProfileOwner): Promise<
  | { kind: "ok"; rows: { gameId: number }[]; capped: boolean }
  | ProfileReadFailure
> {
  try {
    const supabase = await getClient();
    const { data, error } = await supabase
      .rpc("profile_games", { p_user_id: ownerId })
      .eq("status", GAME_LIBRARY_TABS.watchlist.status)
      .order("list_position", { ascending: true })
      .limit(CLASSIFY_ROWS);
    if (error) return failure(error.code);
    const { rows, capped } = capRows(z.array(gameRowSchema).parse(data));
    return {
      kind: "ok",
      rows: rows.map((row) => ({ gameId: row.game_id })),
      capped,
    };
  } catch {
    return listReadFailed();
  }
}

/** The games pages placed by release date rather than read as stored. */
export function isWantToPlayPage(
  page: LibraryPageKey,
): page is "watchlist" | "coming-soon" {
  return page === "watchlist" || page === "coming-soon";
}
