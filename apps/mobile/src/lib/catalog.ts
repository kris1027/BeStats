import {
  v1GenresSchema,
  v1ListSchema,
  v1PlatformsSchema,
  v1SearchSchema,
} from "@bestats/core/api/v1/browse";
import {
  v1SimilarGamesSchema,
  v1TitleExtrasSchema,
} from "@bestats/core/api/v1/extras";
import { v1GameSchema } from "@bestats/core/api/v1/game";
import {
  type V1Season,
  v1SeasonSchema,
  v1ShowSchema,
} from "@bestats/core/api/v1/show";
import type { LibraryType } from "@bestats/core/catalog/media-type";
import { type SearchParams, searchHref } from "@bestats/core/search/params";
import type { EpisodePlace } from "@bestats/core/tv/library-page";

import { apiRequest } from "./api";

/**
 * The first segment of every public catalog query key. It is never
 * `PRIVATE_QUERY_ROOT`, so `clearPrivateQueries()` keeps these on sign out
 * and a signed out visitor can keep browsing (prompts/mobile-app-shell-catalog.md at v0.0.105,
 * decision 9; spec 0033, AC-13).
 */
export const CATALOG_QUERY_ROOT = "catalog";

/**
 * Query keys of the public catalog reads, all under `CATALOG_QUERY_ROOT` so
 * public data stays apart from user state (AGENTS.md section 11).
 */
export const catalogKeys = {
  list: (type: LibraryType, slug: string) =>
    [CATALOG_QUERY_ROOT, "list", type, slug] as const,
  search: (params: SearchParams) =>
    [CATALOG_QUERY_ROOT, "search", searchHref({ ...params, page: 1 })] as const,
  genres: (type: LibraryType) => [CATALOG_QUERY_ROOT, "genres", type] as const,
  platforms: () => [CATALOG_QUERY_ROOT, "platforms"] as const,
  show: (id: number) => [CATALOG_QUERY_ROOT, "show", id] as const,
  season: (showId: number, seasonNumber: number) =>
    [CATALOG_QUERY_ROOT, "season", showId, seasonNumber] as const,
  game: (id: number) => [CATALOG_QUERY_ROOT, "game", id] as const,
  movie: (id: number) => [CATALOG_QUERY_ROOT, "movie", id] as const,
  extras: (type: "movie" | "show", id: number) =>
    [CATALOG_QUERY_ROOT, "extras", type, id] as const,
  similarGames: (id: number) =>
    [CATALOG_QUERY_ROOT, "similar-games", id] as const,
};

/**
 * `GET /api/v1/movies/{id}/extras` or `/shows/{id}/extras`: the trailer, age
 * rating, Where to watch and More like this, the country already picked by
 * the server from the connection, the web's rule (prompts/
 * mobile-look-title-extras.md, decision 1). Kept under the public root: it is
 * catalog data, not the user's, so sign out keeps it.
 */
export function fetchTitleExtras(type: "movie" | "show", id: number) {
  return apiRequest(`/api/v1/${type}s/${id}/extras`, v1TitleExtrasSchema);
}

/**
 * `GET /api/v1/games/{id}/similar`: a game's More like this as cards, built
 * by the server exactly as the web's section (decision 3).
 */
export function fetchSimilarGames(id: number) {
  return apiRequest(`/api/v1/games/${id}/similar`, v1SimilarGamesSchema);
}

/**
 * `GET /api/v1/lists/{type}/{list}?page=`: one 24 title page of a catalog
 * list, the page the web's list page shows (spec 0035, API surface).
 */
export function fetchList(type: LibraryType, slug: string, page: number) {
  const query = page > 1 ? `?page=${page}` : "";
  return apiRequest(
    `/api/v1/lists/${type}/${encodeURIComponent(slug)}${query}`,
    v1ListSchema,
  );
}

/**
 * `GET /api/v1/search`, with the query string core's `searchHref` writes, so
 * the app sends exactly the params the web's `/search` URL would hold for
 * the same filters (AGENTS.md section 10). `page` is a TMDB cursor in a
 * filtered title search and a page number otherwise; both come from the
 * previous answer's `nextPage`.
 */
export function fetchSearch(params: SearchParams, page: number) {
  const href = searchHref(params, { page });
  return apiRequest(`/api/v1${href}`, v1SearchSchema);
}

/**
 * `GET /api/v1/genres?type=`: the search filter's genre choices, read through
 * `/api/v1` because the phone holds no catalog key (AGENTS.md section 5).
 */
export function fetchGenres(type: LibraryType) {
  return apiRequest(`/api/v1/genres?type=${type}`, v1GenresSchema);
}

/**
 * `GET /api/v1/platforms`: IGDB's platforms for a games search's Platforms
 * filter, the same list the API's search parser checks ids against, read
 * through `/api/v1` because the phone holds no catalog key (AGENTS.md
 * section 5; prompts/mobile-look-search.md at v0.0.105, decision 4).
 */
export function fetchPlatforms() {
  return apiRequest("/api/v1/platforms", v1PlatformsSchema);
}

/**
 * `GET /api/v1/shows/{id}`: the public show detail, read through `/api/v1`
 * because the phone holds no catalog key (AGENTS.md section 5).
 */
export function fetchShow(id: number) {
  return apiRequest(`/api/v1/shows/${id}`, v1ShowSchema);
}

/**
 * `GET /api/v1/games/{id}`: the public game detail, read through `/api/v1`
 * because the phone holds no catalog key (AGENTS.md section 5).
 */
export function fetchGame(id: number) {
  return apiRequest(`/api/v1/games/${id}`, v1GameSchema);
}

/**
 * `GET /api/v1/shows/{id}/seasons/{n}`: a season's episodes with their UTC
 * air dates, read through `/api/v1` because the phone holds no catalog key
 * (AGENTS.md section 5).
 */
export function fetchSeason(showId: number, seasonNumber: number) {
  return apiRequest(
    `/api/v1/shows/${showId}/seasons/${seasonNumber}`,
    v1SeasonSchema,
  );
}

/**
 * The episode at `place` in a season read, or undefined when TMDB no longer
 * lists it. An Up next card's name and its Mark watched action both look the
 * next episode up this way, from the one cached season read, so the two can
 * never name different episodes (prompts/mobile-look-verify-extras.md at v0.0.105,
 * decision 3; AGENTS.md section 14, never invent unavailable data).
 */
export function findEpisode(season: V1Season, place: EpisodePlace) {
  return season.episodes.find((item) => item.episodeNumber === place.episode);
}
