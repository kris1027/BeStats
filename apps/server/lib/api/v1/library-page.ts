import "server-only";

import { nextPageOf, V1_PAGE_SIZE } from "@bestats/core/api/v1/browse";
import type {
  LibraryList,
  LibraryPageKey,
  LibraryPath,
} from "@bestats/core/catalog/library-list";
import type { LibraryType } from "@bestats/core/catalog/media-type";
import { todayUtc } from "@bestats/core/tv/air-status";

import {
  libraryLastPage,
  type PlacementQuery,
} from "@/lib/tracking/library-lists";

import { type V1Outcome, v1Fail } from "./with-v1";

/**
 * What `/me/library` and `/profiles/{userId}/library` share around placement
 * (spec 0044, Key invariants): which placer a page goes to, and the notes and
 * paging of the answer. Each route keeps its own row source and card, since
 * those are what differ between your own Library and someone else's.
 */

/** What either route is asked for, already validated. */
export type LibraryPageRequest = {
  type: LibraryType;
  path: LibraryPath;
  page: number;
};

/** A library page's placed entries and its notes, or a refusal. */
export type PlacedPage<Entry> =
  | {
      kind: "ok";
      entries: Entry[];
      total: number;
      failedCount: number;
      capped: boolean;
    }
  | { kind: "failure"; outcome: V1Outcome };

/** One placer per type, each reading rows from its route's own source. */
type Placers<Entry> = {
  shows: (query: PlacementQuery<LibraryList>) => Promise<PlacedPage<Entry>>;
  movies: (query: PlacementQuery<LibraryList>) => Promise<PlacedPage<Entry>>;
  games: (
    pageKey: LibraryPageKey,
    page: number,
    today: string,
  ) => Promise<PlacedPage<Entry>>;
};

/** The card of a title the catalog no longer has. */
export const MISSING = { kind: "missing" } as const;

/** A systemic catalog failure on a page that places titles by its dates. */
export const CATALOG_FAILED: PlacedPage<never> = {
  kind: "failure",
  outcome: v1Fail("catalog_unavailable"),
};

/**
 * Sends the page to its type's placer, with today read once per request.
 *
 * @param pageKey The page `libraryPageAt` found for the request's type and
 *   route; the client never names a key.
 */
export async function placeLibraryPage<Entry>(
  { type, page }: LibraryPageRequest,
  pageKey: LibraryPageKey,
  placers: Placers<Entry>,
): Promise<PlacedPage<Entry>> {
  const today = todayUtc(new Date());
  if (type === "game") return placers.games(pageKey, page, today);
  if (pageKey === "coming-soon") {
    // `libraryPageAt` never gives a shows or movies tab this key.
    return { kind: "failure", outcome: v1Fail("not_found") };
  }
  const query = { tab: pageKey, page, today };
  return type === "tv" ? placers.shows(query) : placers.movies(query);
}

/** The answer's body: the request, its entries, the notes and the paging. */
export function libraryPageBody<Entry>(
  { type, path, page }: LibraryPageRequest,
  {
    total,
    failedCount,
    capped,
  }: { total: number; failedCount: number; capped: boolean },
  entries: Entry[],
) {
  return {
    type,
    path,
    page,
    pageSize: V1_PAGE_SIZE as typeof V1_PAGE_SIZE,
    entries,
    total,
    failedCount,
    capped,
    nextPage: nextPageOf(page, libraryLastPage(total)),
  };
}
