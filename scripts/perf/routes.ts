/**
 * The route map `pnpm perf:api` times (spec 0037, feature design, Route map).
 *
 * Each entry is one call a baseline screen makes, read from the screen's
 * queries in `apps/mobile/src/` (the screen names come from the scope's
 * baseline set). `route` is the route file's folder under
 * `apps/web/app/api/v1/`, so the AC-17 coverage test can match every route
 * file against this map or the exclude list below. IDs are fixed so two runs
 * measure the same thing.
 *
 * Plain data with erasable types only, so Node's type stripping runs it as is
 * and the web's Vitest can import it for the coverage test.
 */

/** The fixed sample titles every run reads. */
export const SAMPLES = {
  /** Grey's Anatomy: 20+ seasons, tracked but left unmarked by the seed. */
  longShow: 1416,
  /** Breaking Bad: an ordinary five season show. */
  show: 1396,
  movie: 550,
  /** The Witcher 3. */
  game: 1942,
  season: 1,
} as const;

export type Method = "GET" | "PUT" | "POST" | "DELETE";

export type RouteEntry = {
  /** The baseline screen that makes the call. */
  screen: string;
  /** A short unique label for the terminal table and the raw JSON. */
  name: string;
  method: Method;
  /** The route file's folder under `apps/web/app/api/v1/`. */
  route: string;
  /** The concrete path requested, query included. */
  path: string;
  /** True for a `me` route, sent with the measure account's token. */
  auth: boolean;
};

const { longShow, show, season } = SAMPLES;

const tvLists = [
  "trending",
  "popular",
  "airing-today",
  "on-the-air",
  "top-rated",
];

const homeIds = ["tv:1396", "tv:1416", "tv:1399", "tv:66732", "tv:94997"];

/** Every read the baseline screens make, timed cold then 20 times warm. */
export const READS: RouteEntry[] = [
  {
    screen: "cold start",
    name: "config",
    method: "GET",
    route: "config",
    path: "/api/v1/config",
    auth: false,
  },
  ...tvLists.map(
    (list): RouteEntry => ({
      screen: "home carousels",
      name: `lists.tv.${list}`,
      method: "GET",
      route: "lists/[type]/[list]",
      path: `/api/v1/lists/tv/${list}`,
      auth: false,
    }),
  ),
  {
    screen: "home carousels",
    name: "me.titles.home",
    method: "GET",
    route: "me/titles",
    path: `/api/v1/me/titles?ids=${homeIds.join(",")}`,
    auth: true,
  },
  ...[longShow, show].flatMap((id): RouteEntry[] => [
    {
      screen: "show page",
      name: `shows.${id}`,
      method: "GET",
      route: "shows/[id]",
      path: `/api/v1/shows/${id}`,
      auth: false,
    },
    {
      screen: "show page",
      name: `shows.${id}.extras`,
      method: "GET",
      route: "shows/[id]/extras",
      path: `/api/v1/shows/${id}/extras`,
      auth: false,
    },
    {
      screen: "show page",
      name: `me.titles.${id}`,
      method: "GET",
      route: "me/titles",
      path: `/api/v1/me/titles?ids=tv:${id}`,
      auth: true,
    },
    {
      screen: "show page",
      name: `shows.${id}.season`,
      method: "GET",
      route: "shows/[id]/seasons/[n]",
      path: `/api/v1/shows/${id}/seasons/${season}`,
      auth: false,
    },
    {
      screen: "show page",
      name: `me.shows.${id}.season`,
      method: "GET",
      route: "me/shows/[id]/seasons/[n]",
      path: `/api/v1/me/shows/${id}/seasons/${season}`,
      auth: true,
    },
  ]),
  ...(
    [
      ["tv", "/up-next"],
      ["tv", "/upcoming"],
      ["tv", "/watched"],
      ["movie", "/watchlist"],
      ["movie", "/watched"],
      ["game", "/want-to-play"],
    ] as const
  ).map(
    ([type, path]): RouteEntry => ({
      screen: "library pages",
      name: `me.library.${type}${path.replace("/", ".")}`,
      method: "GET",
      route: "me/library",
      path: `/api/v1/me/library?${new URLSearchParams({ type, path, page: "1" })}`,
      auth: true,
    }),
  ),
  {
    screen: "search",
    name: "search.tv",
    method: "GET",
    route: "search",
    path: "/api/v1/search?type=tv&q=office",
    auth: false,
  },
  {
    screen: "search",
    name: "search.movie.genre",
    method: "GET",
    route: "search",
    path: "/api/v1/search?type=movie&q=star&genre=878",
    auth: false,
  },
  {
    screen: "search",
    name: "search.game.platform",
    method: "GET",
    route: "search",
    path: "/api/v1/search?type=game&q=zelda&platform=130",
    auth: false,
  },
  {
    screen: "search",
    name: "genres.tv",
    method: "GET",
    route: "genres",
    path: "/api/v1/genres?type=tv",
    auth: false,
  },
  {
    screen: "search",
    name: "platforms",
    method: "GET",
    route: "platforms",
    path: "/api/v1/platforms",
    auth: false,
  },
];

/**
 * The one write in the baseline set: marking an episode watched, timed as 20
 * mark then unmark pairs (spec 0037, AC-7). The episode is the first unmarked,
 * aired regular episode of the long show's season, read before writing.
 * The app sends both halves as `PUT` with `watched` true then false.
 */
export const EPISODE_WRITE = {
  screen: "mark an episode",
  name: "me.episodes.put",
  method: "PUT",
  route: "me/episodes/[episodeId]",
  showId: longShow,
  season,
} as const;

/**
 * Routes no baseline screen calls, each with its reason (spec 0037, AC-17).
 * A new route file must land in the map above or here, or the coverage test
 * fails.
 */
export const EXCLUDED: Record<string, string> = {
  "me/account/delete": "destructive; deletes the measure account",
  "me/profile": "the Account tab, not in the baseline set",
  "me/episodes/[episodeId]/restore": "Undo restore, not in the baseline set",
  "me/games/[id]": "a game status write, not in the baseline set",
  "me/games/[id]/restore": "Undo restore, not in the baseline set",
  "me/movies/[id]/rating": "a movie write, not in the baseline set",
  "me/movies/[id]/watched": "a movie write, not in the baseline set",
  "me/movies/[id]/watched/restore": "Undo restore, not in the baseline set",
  "me/movies/[id]/watchlist": "a movie write, not in the baseline set",
  "me/movies/[id]/watchlist/restore": "Undo restore, not in the baseline set",
  "me/shows/[id]/seasons/[n]/watched":
    "a season write, not in the baseline set (the seed uses it)",
  "me/shows/[id]/seasons/[n]/watched/restore":
    "Undo restore, not in the baseline set",
  "me/shows/[id]/tracking": "a tracking write, not in the baseline set",
  "me/shows/[id]/tracking/restore": "Undo restore, not in the baseline set",
  "movies/[id]": "the movie page is not in the baseline set",
  "movies/[id]/extras": "the movie page is not in the baseline set",
  "games/[id]": "the game page is not in the baseline set",
  "games/[id]/similar": "the game page is not in the baseline set",
};

/** Every route folder the map times, writes included. */
export function mappedRoutes(): Set<string> {
  return new Set([...READS.map((entry) => entry.route), EPISODE_WRITE.route]);
}
