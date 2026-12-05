/**
 * The baseline routes `upstream-calls.test.ts` counts upstream calls for
 * (spec 0037, feature design, Route map). Each entry is one call a baseline
 * screen of the app makes, read from the screen's queries in
 * `apps/mobile/src/`. `route` is the route file's folder under
 * `apps/server/app/api/v1/`. IDs are fixed so two runs measure the same thing.
 *
 * It lived in `scripts/perf/` beside the timing scripts, which went with the
 * old website (spec 0038); the call ceilings stay as an API guard.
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
  /** The route file's folder under `apps/server/app/api/v1/`. */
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
