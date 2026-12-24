import "server-only";

import { nextPageOf, V1_PAGE_SIZE } from "@bestats/core/api/v1/browse";
import type {
  V1ProfileLibrary,
  V1ProfileLibraryEntry,
} from "@bestats/core/api/v1/people";
import type {
  LibraryList,
  LibraryPageKey,
  LibraryPath,
} from "@bestats/core/catalog/library-list";
import {
  gameHref,
  type LibraryType,
  titleHref,
} from "@bestats/core/catalog/media-type";
import { todayUtc } from "@bestats/core/tv/air-status";

import type { GameSummary } from "@/lib/igdb";
import type { BearerUser } from "@/lib/supabase/bearer";
import {
  getLibraryGames,
  isWantToPlayPage,
  placeWantToPlay,
} from "@/lib/tracking/game-library";
import {
  getLibraryMovieTitles,
  libraryLastPage,
  type PlacementQuery,
  placeMovieTab,
  placeShowTab,
} from "@/lib/tracking/library-lists";
import {
  type ProfileOwner,
  type ProfileReadFailure,
  readProfileGames,
  readProfilePlannedMovies,
  readProfileShows,
  readProfileWantToPlay,
  readProfileWatchedMovies,
} from "@/lib/tracking/profile-source";

import { type V1Outcome, v1Fail, v1Ok } from "./with-v1";

type Placed = Pick<
  V1ProfileLibrary,
  "entries" | "total" | "failedCount" | "capped"
>;

type PlacedPage =
  | ({ kind: "ok" } & Placed)
  | { kind: "failure"; outcome: V1Outcome };

const CATALOG_FAILED: PlacedPage = {
  kind: "failure",
  outcome: v1Fail("catalog_unavailable"),
};

/** A refused read is a 404, so lost access never looks like an empty page. */
function readFailure({ kind }: ProfileReadFailure): PlacedPage {
  return {
    kind: "failure",
    outcome: v1Fail(kind === "not_found" ? "not_found" : "internal"),
  };
}

/**
 * `GET /api/v1/profiles/{userId}/library` (spec 0044): one page of another
 * person's library. The sibling of `readLibraryPage`: the same placement, order
 * and 500 title ceiling, from rows the `profile_*` functions give after
 * checking this caller's access.
 *
 * An entry carries the owner's score and catalog facts alone. It never reads
 * `/me/titles`, so the caller's own state cannot show up on someone else's
 * card, and it leaves out the community rating (AC-7) and every time of the
 * owner's (AC-8). When the catalog is down, a page of stored rows still lists
 * its titles with `card: null` (AC-12).
 *
 * @param ownerId The person looked at, from the path. It grants nothing.
 */
export async function readProfileLibraryPage(
  user: BearerUser,
  ownerId: string,
  request: { type: LibraryType; path: LibraryPath; page: number },
  pageKey: LibraryPageKey,
): Promise<V1Outcome> {
  const { type, path, page } = request;
  const owner: ProfileOwner = { ownerId, getClient: async () => user.client };
  const today = todayUtc(new Date());

  let placed: PlacedPage;
  if (type === "game") {
    placed = await placeGames(owner, pageKey, page, today);
  } else if (pageKey === "coming-soon") {
    // `libraryPageAt` never gives a shows or movies tab this key.
    return v1Fail("not_found");
  } else {
    const query = { tab: pageKey, page, today };
    placed =
      type === "tv"
        ? await placeShows(owner, query)
        : await placeMovies(owner, query);
  }
  if (placed.kind === "failure") return placed.outcome;

  const body: V1ProfileLibrary = {
    type,
    path,
    page,
    pageSize: V1_PAGE_SIZE,
    entries: placed.entries,
    total: placed.total,
    failedCount: placed.failedCount,
    capped: placed.capped,
    nextPage: nextPageOf(page, libraryLastPage(placed.total)),
  };
  return v1Ok(body);
}

const MISSING = { kind: "missing" } as const;

async function placeShows(
  owner: ProfileOwner,
  query: PlacementQuery<LibraryList>,
): Promise<PlacedPage> {
  const read = await readProfileShows(owner);
  if (read.kind !== "ok") return readFailure(read);
  const tab = await placeShowTab(query, read);
  if (tab.kind !== "ok") return CATALOG_FAILED;
  return {
    ...tab,
    entries: tab.cards.map((card): V1ProfileLibraryEntry => {
      const base = {
        type: "tv" as const,
        id: card.showId,
        path: titleHref("tv", card.showId),
        rating: read.ratings.get(card.showId) ?? null,
      };
      if (card.page === "missing") return { ...base, card: MISSING };
      const { showId: _id, title, ...place } = card;
      return {
        ...base,
        card: {
          kind: "title",
          name: title.name,
          posterUrl: title.posterUrl,
          place,
        },
      };
    }),
  };
}

async function placeMovies(
  owner: ProfileOwner,
  query: PlacementQuery<LibraryList>,
): Promise<PlacedPage> {
  const { tab: list, page, today } = query;
  if (list === "watched") return placeWatchedMovies(owner, page);
  const read = await readProfilePlannedMovies(owner);
  if (read.kind !== "ok") return readFailure(read);
  const tab = await placeMovieTab({ tab: list, page, today }, read);
  if (tab.kind !== "ok") return CATALOG_FAILED;
  return {
    ...tab,
    entries: tab.cards.map((card) =>
      movieEntry(
        { id: card.movieId, rating: read.ratings.get(card.movieId) ?? null },
        card.page === "missing"
          ? MISSING
          : {
              kind: "title",
              name: card.title.name,
              posterUrl: card.title.posterUrl,
              releaseDate: card.releaseDate,
            },
      ),
    ),
  };
}

async function placeWatchedMovies(
  owner: ProfileOwner,
  page: number,
): Promise<PlacedPage> {
  const read = await readProfileWatchedMovies(owner, page);
  if (read.kind !== "ok") return readFailure(read);
  const titles = await getLibraryMovieTitles(read.rows.map((row) => row.id));
  return {
    kind: "ok",
    entries: read.rows.map((row) => {
      if (titles.kind === "failed") return movieEntry(row, null);
      const movie = titles.movies.get(row.id);
      return movieEntry(
        row,
        movie === undefined
          ? MISSING
          : {
              kind: "title",
              name: movie.title,
              posterUrl: movie.posterUrl,
              releaseDate: movie.releaseDate,
            },
      );
    }),
    total: read.total,
    failedCount: 0,
    capped: false,
  };
}

function movieEntry(
  row: { id: number; rating: number | null },
  card: Extract<V1ProfileLibraryEntry, { type: "movie" }>["card"],
): V1ProfileLibraryEntry {
  return { type: "movie", ...row, path: titleHref("movie", row.id), card };
}

async function placeGames(
  owner: ProfileOwner,
  pageKey: LibraryPageKey,
  page: number,
  today: string,
): Promise<PlacedPage> {
  if (isWantToPlayPage(pageKey)) {
    const read = await readProfileWantToPlay(owner);
    if (read.kind !== "ok") return readFailure(read);
    const tab = await placeWantToPlay({ tab: pageKey, page, today }, read);
    if (tab.kind !== "ok") return CATALOG_FAILED;
    return {
      kind: "ok",
      // A Want to play row cannot hold a score (spec 0024, AC-2).
      entries: tab.rows.map((row) =>
        gameEntry({ id: row.gameId, rating: null }, tab.games),
      ),
      total: tab.total,
      failedCount: 0,
      capped: tab.capped,
    };
  }

  const read = await readProfileGames(owner, pageKey, page);
  if (read.kind !== "ok") return readFailure(read);
  const games = await getLibraryGames(read.rows.map((row) => row.id));
  return {
    kind: "ok",
    entries: read.rows.map((row) =>
      gameEntry(row, games.kind === "failed" ? null : games.games),
    ),
    total: read.total,
    failedCount: 0,
    capped: false,
  };
}

/** @param games The catalog's answer, or null when it could not be read. */
function gameEntry(
  row: { id: number; rating: number | null },
  games: ReadonlyMap<number, GameSummary> | null,
): V1ProfileLibraryEntry {
  const game = games?.get(row.id);
  return {
    type: "game",
    ...row,
    path: gameHref(row.id),
    card:
      games === null
        ? null
        : game === undefined
          ? MISSING
          : {
              kind: "title",
              name: game.name,
              coverUrl: game.coverUrl,
              releaseDate: game.releaseDate,
            },
  };
}
