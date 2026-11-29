/**
 * The measure account's library (spec 0037, AC-9): fixed TMDB and IGDB IDs,
 * so every baseline and every later before and after number reads the same
 * library. `pnpm perf:seed` writes only what is missing from it.
 *
 * About 50 tracked shows, 100 movies and 25 games, the size a heavy user's
 * library pages reach. Three shows of 10 or more seasons are fully marked, so
 * progress and Up next do real work. The long show the episode write uses
 * (`SAMPLES.longShow` in `routes.ts`) is tracked and left unmarked.
 */

/** Shows marked watched end to end: Friends, Supernatural, The Big Bang Theory. */
export const FULLY_MARKED_SHOWS = [1668, 1622, 1418];

/** Tracked shows, the fully marked ones and the long sample show included. */
export const TRACKED_SHOWS = [
  ...FULLY_MARKED_SHOWS,
  1416,
  1396,
  1399,
  66732,
  94997,
  60059,
  2316,
  1408,
  456,
  1100,
  1402,
  60735,
  1434,
  46952,
  1403,
  63174,
  69050,
  1412,
  4614,
  1405,
  1398,
  1438,
  1421,
  93405,
  71446,
  76479,
  82856,
  84958,
  85271,
  100088,
  136315,
  95396,
  87108,
  70523,
  1920,
  4607,
  19885,
  62560,
  61889,
  44217,
  1407,
  67744,
  65494,
  2190,
  615,
  60625,
  48891,
];

/** Movies on the watchlist (planned, not watched). */
export const PLANNED_MOVIES = [
  550, 603, 155, 680, 13, 278, 238, 240, 424, 389, 129, 497, 122, 120, 121,
  157336, 27205, 19995, 299534, 299536, 24428, 118340, 76341, 693134, 438631,
  872585, 346698, 569094, 324857, 105, 165, 196, 85, 89, 87, 217, 1891, 1892,
  1893, 1894, 1895, 11, 140607, 181808, 181812, 330459, 348, 679, 8077, 126889,
  597, 98, 807, 274, 769, 510, 77, 37165, 76600, 361743,
];

/** Movies marked watched. Every one is long released, so the gate allows it. */
export const WATCHED_MOVIES = [
  502356, 545611, 634649, 299537, 284054, 102899, 271110, 284053, 315635, 1726,
  10138, 68721, 1771, 100402, 10681, 862, 863, 10193, 301528, 12, 585, 9806,
  2062, 14160, 150540, 354912, 508442, 8587, 671, 672, 673, 674, 675, 767,
  12444, 12445, 49026, 272, 414906, 475557,
];

export type GameStatus = "want_to_play" | "playing" | "finished";

/** Listed games and the status each one holds. All are released. */
export const GAMES: [id: number, status: GameStatus][] = [
  [1942, "finished"],
  [1020, "finished"],
  [119133, "playing"],
  [7346, "finished"],
  [1877, "playing"],
  [25076, "want_to_play"],
  [472, "finished"],
  [72, "finished"],
  [71, "finished"],
  [233, "want_to_play"],
  [1009, "playing"],
  [14593, "want_to_play"],
  [19560, "playing"],
  [11133, "want_to_play"],
  [2155, "want_to_play"],
  [26758, "playing"],
  [119171, "playing"],
  [113112, "want_to_play"],
  [17000, "playing"],
  [121, "want_to_play"],
  [1905, "want_to_play"],
  [115, "want_to_play"],
  [2963, "playing"],
  [26226, "want_to_play"],
  [109462, "want_to_play"],
];
