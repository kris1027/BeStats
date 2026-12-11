/**
 * The types this module returns. TMDB's own naming and its nulls stop here.
 *
 * Nothing in `snake_case` and no raw TMDB object crosses the module boundary
 * (spec 0002, AC-7), so a field rename upstream is a change in this module
 * rather than a search across every component. Missing data is `null`
 * throughout, never zero, an empty string or placeholder text (AC-13).
 */

/**
 * A show's status in TMDB's documented wording, or `""` when TMDB sends none
 * or a value outside this list. A closed union so the Watched card's Finished
 * label (spec 0020, AC-12) compares against known words a typo cannot slip
 * past, and the normalizer maps anything new to `""`, which reads as
 * ongoing: an unknown status never labels a show Finished.
 */
export type TmdbShowStatus =
  | "Returning Series"
  | "Planned"
  | "In Production"
  | "Ended"
  | "Canceled"
  | "Pilot"
  | "";

export type Genre = {
  id: number;
  name: string;
};

export type CastMember = {
  personId: number;
  /**
   * Unique per credit. `personId` is not: TMDB lists an actor once per role,
   * so it is what a list of credits keys on.
   */
  creditId: string;
  name: string;
  character: string;
  profileUrl: string | null;
  order: number;
};

/** TMDB's pagination envelope, returned unchanged and never recomputed. */
export type Paged<T> = {
  page: number;
  results: T[];
  totalPages: number;
  totalResults: number;
};

export type MovieSummary = {
  id: number;
  title: string;
  posterUrl: string | null;
  releaseDate: string | null;
  releaseYear: number | null;
  overview: string | null;
  /** TMDB's community rating. Never the signed in user's personal rating. */
  tmdbRating: number | null;
  tmdbVoteCount: number;
  /**
   * TMDB's `genre_ids`, which a list result carries instead of `genres`.
   * Search checks them itself, because `/search` ignores genre filters
   * (spec 0010, AC-13). Missing means `[]`, never a guess.
   */
  genreIds: number[];
  /**
   * The wide artwork at `BACKDROP_SIZE`, which list results carry too, so a
   * landing's wide cards and hero cost no detail read (prompts/home-parallax-landing.md at v0.0.105).
   */
  backdropUrl: string | null;
};

export type Movie = Omit<MovieSummary, "overview"> & {
  /**
   * TMDB's adult flag. Discover already excludes adult titles, but a detail
   * read by id does not, so the page checks this and answers not found
   * (spec 0006, AC-9). A missing flag is `false`.
   */
  adult: boolean;
  /**
   * The overview a page should show: English when TMDB has one, otherwise the
   * translation in the movie's original language, otherwise null. Never a
   * machine translation and never placeholder text (spec 0006, AC-5).
   */
  overview: string | null;
  /** ISO 639-1 code of `overview` (`"en"` for English), null with no overview. */
  overviewLanguage: string | null;
  originalTitle: string;
  originalLanguage: string;
  tagline: string | null;
  runtimeMinutes: number | null;
  genres: Genre[];
  cast: CastMember[];
  /** TMDB's English status word as is, for example `Released` (spec 0022, AC-16). */
  status: string | null;
  /** US dollars; null when TMDB reports 0 or nothing. */
  budget: number | null;
  /** US dollars; null when TMDB reports 0 or nothing. */
  revenue: number | null;
  productionCompanies: Company[];
  /** Crew job `Director`, in credit order, deduplicated (spec 0022, AC-15). */
  directors: string[];
  /**
   * Crew jobs `Screenplay` and `Writer` (not `Story`), deduplicated in credit
   * order, then capped at 3 (spec 0022, AC-15).
   */
  writers: string[];
};

export type TvShowSummary = {
  id: number;
  name: string;
  posterUrl: string | null;
  firstAirDate: string | null;
  firstAirYear: number | null;
  overview: string | null;
  tmdbRating: number | null;
  tmdbVoteCount: number;
  /** As on `MovieSummary`. */
  genreIds: number[];
  /** As on `MovieSummary`. */
  backdropUrl: string | null;
};

export type SeasonSummary = {
  seasonNumber: number;
  name: string;
  episodeCount: number;
  airDate: string | null;
  posterUrl: string | null;
  /** Derived from `seasonNumber === 0`; TMDB supplies no such flag. */
  isSpecials: boolean;
};

/**
 * One person in a show's series cast (spec 0009, AC-8). The same shape as a
 * movie credit, so `CastRow` renders both; `creditId` and `character` come
 * from the role the person played in the most episodes.
 */
export type ShowCastMember = CastMember;

/**
 * TMDB's `last_episode_to_air` or `next_episode_to_air`, reduced to the
 * episode's place and date (spec 0020, AC-7). Null when TMDB sends none, or
 * a value that is malformed (no numbers, an episode number of 0, a date that
 * is not a real day), so one bad field never fails the whole show.
 */
export type EpisodeToAir = {
  seasonNumber: number;
  episodeNumber: number;
  /** TMDB's `air_date`, a real `YYYY-MM-DD` day, or null when it has none. */
  airDate: string | null;
};

export type TvShow = Omit<TvShowSummary, "overview"> & {
  /** As on `Movie`: a read by id does not exclude adult titles (spec 0009, AC-14). */
  adult: boolean;
  /** Resolved exactly like `Movie.overview` (spec 0009, AC-6). */
  overview: string | null;
  overviewLanguage: string | null;
  originalLanguage: string;
  tagline: string | null;
  /** TMDB's own wording, for example `Ended`. Scope feature 16 interprets it. */
  status: TmdbShowStatus;
  inProduction: boolean;
  lastAirDate: string | null;
  /**
   * The year of `lastAirDate`, from the same `yearFromDate` as `firstAirYear`,
   * so the air span never parses a TMDB date outside this module.
   */
  lastAirYear: number | null;
  numberOfSeasons: number;
  numberOfEpisodes: number;
  genres: Genre[];
  /**
   * No `cast`: the series cast is its own read, `getShowCast`, so the show
   * read that progress and list screens reuse stays small (spec 0009, AC-20).
   */
  seasons: SeasonSummary[];
  /** The latest episode TMDB says has aired, which classification counts from. */
  lastEpisodeToAir: EpisodeToAir | null;
  /** The next episode TMDB has announced, dated or not. */
  nextEpisodeToAir: EpisodeToAir | null;
  /** TMDB's English type word as is, for example `Miniseries` (spec 0022, AC-16). */
  type: string | null;
  /** `created_by` names, at most 3 (spec 0022, AC-15). */
  createdBy: string[];
  networks: Company[];
  productionCompanies: Company[];
};

/** A production company or a network (spec 0022, AC-16). */
export type Company = {
  id: number;
  name: string;
  /** `w154`, or null when TMDB has no logo, so the name shows instead. */
  logoUrl: string | null;
};

/** One trailer a title page offers (prompts/more-trailers.md, decision 2). */
export type Trailer = {
  /** A YouTube video key, already checked against `[A-Za-z0-9_-]{6,20}`. */
  key: string;
  name: string;
};

/** One watch provider (spec 0022, AC-12). */
export type Provider = {
  id: number;
  name: string;
  /** `w92`, or null when TMDB has no logo, so the name shows instead. */
  logoUrl: string | null;
};

/**
 * One country's watch providers, already grouped, deduplicated and ordered
 * (spec 0022, AC-12). A provider may sit in more than one group.
 */
export type RegionProviders = {
  /** TMDB's watch page for the title in this country. */
  link: string | null;
  /** `flatrate`. */
  stream: Provider[];
  /** `free` then `ads`, merged by provider id. */
  free: Provider[];
  /** `rent` then `buy`, merged by provider id. */
  rentOrBuy: Provider[];
};

/**
 * The extras of one title, every country at once (spec 0022, AC-8, AC-9).
 * Region maps are keyed by ISO 3166-1 code; the page reads its visitor's
 * entry after the cached read returns, so no request state enters the cache.
 */
type TitleExtras<Recommendations> = {
  /** The first of `trailers`, kept for answers older apps read. */
  trailer: Trailer | null;
  /** At most `TRAILER_LIMIT`, trailers before teasers. */
  trailers: Trailer[];
  recommendations: Recommendations;
  watchProviders: Record<string, RegionProviders>;
  /** The certification already picked per country by the AC-13 rule. */
  ageRatings: Record<string, string>;
};

/**
 * Page 1 of a movie's recommendations, in the tagged shape `CatalogListCards`
 * renders (spec 0022, AC-14), adult titles already dropped.
 */
export type MovieExtras = TitleExtras<{
  mediaType: "movie";
  paged: Paged<MovieSummary>;
}>;

/** The show twin of `MovieExtras`. */
export type TvExtras = TitleExtras<{
  mediaType: "tv";
  paged: Paged<TvShowSummary>;
}>;

export type Episode = {
  id: number;
  /** Injected from the request argument; TMDB's season payload omits it. */
  showId: number;
  seasonNumber: number;
  episodeNumber: number;
  /**
   * Nullable on purpose. An episode is never dropped for a missing display
   * field, because a missing episode would corrupt the progress counts scope
   * features 14 to 16 derive (spec 0002, AC-9).
   */
  name: string | null;
  overview: string | null;
  /**
   * TMDB's `air_date`, unchanged. Null means TMDB has no confirmed date, and
   * is never coerced to today. The eligibility rule built on it belongs to
   * scope features 12 and 14.
   */
  airDate: string | null;
  stillUrl: string | null;
  runtimeMinutes: number | null;
  tmdbRating: number | null;
};

export type SeasonDetail = {
  seasonNumber: number;
  name: string;
  overview: string | null;
  airDate: string | null;
  posterUrl: string | null;
  episodes: Episode[];
};

/** The return of `getShowEpisodes`. */
export type ShowEpisodes = {
  /** Every regular episode, ordered by season number then episode number. */
  episodes: Episode[];
  /**
   * True only when every regular season was read successfully. A false read
   * must never show a progress number, per AGENTS.md section 9.
   */
  complete: boolean;
  failedSeasonNumbers: number[];
  /**
   * TMDB's `status` for the show (`Ended`, `Canceled`, `Returning Series`,
   * ...), `""` when missing. Copied from the same show read that listed the
   * seasons, so the status and the episodes always come from one snapshot
   * (spec 0015, AC-1).
   */
  showStatus: TmdbShowStatus;
};

/** The return of the batch helpers: what was found, and what TMDB has lost. */
export type BatchResult<T> = {
  found: T[];
  missingIds: number[];
};

/** Filters TMDB's discover endpoints accept. Search endpoints accept none. */
export type DiscoverOptions = {
  /** Every one of these genres, not any of them (spec 0010, AC-10). */
  genreIds?: number[];
  year?: number;
  minRating?: number;
  /**
   * Sent as `vote_count.gte`. Search sets it with a minimum rating so a title
   * rated 9 by three people does not top the list (spec 0010, AC-12).
   */
  minVoteCount?: number;
  page?: number;
};

/** Parameters TMDB's search endpoints actually accept. */
export type SearchOptions = {
  page?: number;
  year?: number;
};

/**
 * The TV lists a landing row reads besides Popular, named as TMDB names them
 * (spec 0021, AC-2). The app's URL slugs live in `lib/catalog/lists.ts`; this
 * module never learns them, so one dispatcher (`lib/catalog-list-read.ts`)
 * is the only place the two vocabularies meet.
 */
export type TvListKind =
  | "trending"
  | "airing_today"
  | "on_the_air"
  | "top_rated";

/** The movie twin of `TvListKind` (spec 0021, AC-2). */
export type MovieListKind =
  | "trending"
  | "now_playing"
  | "upcoming"
  | "top_rated";

/** The one option a list read takes: TMDB's page, 1 when left out. */
export type ListOptions = {
  page?: number;
};
