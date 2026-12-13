import type { IGDB_DISCOVER_PAGE_SIZES } from "./constants";

/**
 * The app's own game types, the only shapes that leave `index.ts` (spec 0023,
 * AC-15). camelCase, closed unions, and `null` wherever IGDB may know nothing:
 * missing stays missing, never zero, placeholder text or today's date.
 */

/** A platform, genre or theme, and the rows of the reference lists. */
export type GameRef = { id: number; name: string };

/**
 * IGDB's game type, closed. `other` covers every id outside the visible set
 * (a DLC, a bundle, a port), so a new IGDB id can never widen the union.
 */
export type GameType =
  | "main_game"
  | "standalone_expansion"
  | "remake"
  | "remaster"
  | "expanded_game"
  | "other";

export type Game = {
  id: number;
  name: string;
  slug: string | null;
  coverUrl: string | null;
  /** The UTC day of IGDB's `first_release_date`, `YYYY-MM-DD`. */
  releaseDate: string | null;
  releaseYear: number | null;
  platforms: GameRef[];
  genres: GameRef[];
  themes: GameRef[];
  summary: string | null;
  gameType: GameType | null;
  /** IGDB's community rating on a 0 to 10 scale, full precision. */
  communityRating: number | null;
  communityRatingCount: number | null;
  /** True when the game fails the catalog filter (AC-10). */
  hidden: boolean;
  /** The richer game page's fields (spec 0031). A list with none is `[]`. */
  storyline: string | null;
  /** Wide 16:9 art for the hero backdrop, the rule `GameSummary` uses. */
  artUrl: string | null;
  /** At most 12, built at `t_1080p`, by `image_id` ascending (AC-6). */
  screenshotUrls: string[];
  /** The first of `trailers`, kept for answers older apps read. */
  trailer: GameVideo | null;
  /** At most `TRAILER_LIMIT`, by IGDB id (prompts/more-trailers.md). */
  trailers: GameVideo[];
  /** IGDB's `similar_games` in order, deduplicated, without this game. */
  similarGameIds: number[];
  developers: string[];
  publishers: string[];
  gameModes: GameRef[];
  playerPerspectives: GameRef[];
  /** The main `franchise` first, then the other `franchises`. */
  franchises: GameRef[];
  /** IGDB's `collections`, shown as Series. */
  series: GameRef[];
  gameEngines: GameRef[];
  /** One per platform, already sorted, TBA last (AC-10). */
  platformReleases: PlatformRelease[];
};

/** A trailer a game page offers: a YouTube id and IGDB's name (AC-4). */
export type GameVideo = { key: string; name: string };

/**
 * A release date at the precision IGDB states (AC-10). A day, month or year
 * carries the UTC `YYYY-MM-DD` of IGDB's timestamp; a quarter carries its
 * year and number; `tba` is IGDB's own TBD.
 */
export type GameReleaseDate =
  | { precision: "day" | "month" | "year"; date: string }
  | { precision: "quarter"; year: number; quarter: 1 | 2 | 3 | 4 }
  | { precision: "tba" };

/**
 * One platform's earliest release (AC-10). `platformId` is the grouping key,
 * kept so two platforms IGDB names alike still render as two entries.
 */
export type PlatformRelease = {
  platformId: number;
  platform: string;
  release: GameReleaseDate;
};

/** What a card, a batch, a search and a discover read carry. */
export type GameSummary = {
  id: number;
  name: string;
  coverUrl: string | null;
  /**
   * The uploaded cover at `t_original`, only when it is wider than
   * `coverUrl`'s 528px, else null: the landing hero's full screen phone art
   * (prompts/detail-backdrop-hero-size.md at v0.0.105, decision 14).
   */
  fullCoverUrl: string | null;
  /**
   * Wide 16:9 art for the games hero and wide cards: an artwork, else a
   * screenshot, else null (spec 0028, AC-6).
   */
  artUrl: string | null;
  releaseDate: string | null;
  releaseYear: number | null;
  communityRating: number | null;
  communityRatingCount: number | null;
  /** Ids only; names come from the reference lists. */
  genreIds: number[];
  platformIds: number[];
  hidden: boolean;
};

/**
 * The two popularity lists (spec 0028, AC-2): `trending` is what IGDB
 * members look at most, `popular` what the most of them are playing.
 */
export type PopularGamesKind = "trending" | "popular";

/** `found` is in no promised order; look games up by id. */
export type BatchResult<T> = { found: T[]; missingIds: number[] };

export type Paged<T> = {
  page: number;
  results: T[];
  hasNextPage: boolean;
  /** IGDB's match count, or null when it sent none. Never a guess. */
  totalResults: number | null;
};

/**
 * The filters search and discover share. Within one id list a game matches on
 * any id; separate filters combine with AND (AC-12).
 */
export type GameFilters = {
  genreIds?: readonly number[];
  platformIds?: readonly number[];
  /** On the 0 to 10 scale. */
  minRating?: number;
  /** At least this many IGDB ratings (spec 0029, AC-19). */
  minRatingCount?: number;
};

export type SearchGamesOptions = GameFilters & {
  query: string;
  /** The UTC year of the first release. */
  year?: number;
  page?: number;
  /** Results per page, 20 (the default) or 24 for `/search` (spec 0029). */
  pageSize?: DiscoverPageSize;
};

export type DiscoverSort =
  | "rating_desc"
  | "rating_count_desc"
  | "release_desc"
  | "release_asc"
  | "hypes_desc";

export type DiscoverGamesOptions = GameFilters & {
  /** A UTC day, `YYYY-MM-DD`, inclusive. */
  releasedFrom?: string;
  /** A UTC day, `YYYY-MM-DD`, inclusive. */
  releasedTo?: string;
  minHypes?: number;
  sort: DiscoverSort;
  page?: number;
  /**
   * Results per page, 20 or 24 (spec 0028, AC-5). 24 fills a games list
   * page's grid; the default 20 keeps G7 and the search read unchanged.
   */
  pageSize?: DiscoverPageSize;
  /**
   * Whether a game needs a value in the sort field, true by default. False
   * keeps the games with none, after the rest, so the count includes them
   * (spec 0029, AC-5).
   */
  requireSortField?: boolean;
};

/** The page sizes search and discover serve (spec 0028, AC-5; spec 0029). */
export type DiscoverPageSize = (typeof IGDB_DISCOVER_PAGE_SIZES)[number];
