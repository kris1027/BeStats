import { airStatus } from "./air-status";

/**
 * The fields of a TMDB episode that progress reads. `getShowEpisodes`
 * returns full `Episode` objects, which satisfy this shape.
 */
export type ProgressEpisode = {
  id: number;
  seasonNumber: number;
  episodeNumber: number;
  airDate: string | null;
};

/** The first eligible episode still to watch, as the Next episode pill shows it. */
export type NextEpisode = {
  id: number;
  seasonNumber: number;
  episodeNumber: number;
};

/**
 * A show's progress (spec 0013, AC-9). `none_aired` is its own answer, never
 * a count of zero: nothing aired means nothing to be behind on, not 0%, and
 * never "complete" (`AGENTS.md` section 9).
 */
export type ShowProgress =
  | { kind: "none_aired" }
  | {
      kind: "counted";
      /** Eligible episodes whose id is in the watched set. */
      watched: number;
      /** Eligible episodes: aired, regular season. Always at least 1. */
      total: number;
      /** The first eligible episode not watched, or null when caught up. */
      next: NextEpisode | null;
    };

/**
 * Progress through a show: watched out of aired regular episodes, and the
 * next one to watch, for the show hero's progress line (spec 0013, AC-10).
 * The library pages place a show from its details read instead
 * (`lib/tv/library-page.ts`, spec 0020), with the same aired and specials
 * rules.
 *
 * Eligible means a regular season episode whose `airStatus` is `aired`, the
 * spec 0011 UTC calendar date rule, unchanged. An upcoming episode, one with
 * no date, and every special (season 0) are left out of both numbers, so a
 * watched special or a watched future episode can never inflate `watched`,
 * and `watched` can never exceed `total`. Watched state is matched by TMDB
 * episode id, so a renumbered episode still counts once.
 *
 * `getShowEpisodes` already leaves specials out and sorts by season then
 * episode; both are applied again here so the rule holds for any caller.
 *
 * @param episodes The show's episodes, from `getShowEpisodes(...).episodes`.
 * @param watchedEpisodeIds The user's watched episode ids for this show.
 * @param today `requestTodayUtc()`, read once per request, outside any cache.
 */
export function showProgress(
  episodes: readonly ProgressEpisode[],
  watchedEpisodeIds: ReadonlySet<number>,
  today: string,
): ShowProgress {
  const eligible = eligibleEpisodes(episodes, today);
  if (eligible.length === 0) return { kind: "none_aired" };

  // One entry per id, so an id TMDB listed twice counts once on both sides.
  const seen = new Set<number>();
  let watched = 0;
  let total = 0;
  let next: NextEpisode | null = null;
  for (const episode of eligible) {
    if (seen.has(episode.id)) continue;
    seen.add(episode.id);
    total += 1;
    if (watchedEpisodeIds.has(episode.id)) {
      watched += 1;
    } else if (next === null) {
      next = {
        id: episode.id,
        seasonNumber: episode.seasonNumber,
        episodeNumber: episode.episodeNumber,
      };
    }
  }

  return { kind: "counted", watched, total, next };
}

/**
 * Whether a season counts toward progress. TMDB season 0 holds specials,
 * which AGENTS.md sections 7 and 9 let a user track and rate but exclude
 * from progress, the library pages and the show rating.
 */
function isRegularSeason(seasonNumber: number): boolean {
  return seasonNumber >= 1;
}

/**
 * The episodes progress counts: regular season (1 or later) and `aired` by
 * the spec 0011 UTC date rule, in season then episode order.
 *
 * @param episodes The show's episodes, in any order.
 * @param today `requestTodayUtc()`.
 */
function eligibleEpisodes<T extends ProgressEpisode>(
  episodes: readonly T[],
  today: string,
): T[] {
  return episodes
    .filter(
      (episode) =>
        isRegularSeason(episode.seasonNumber) &&
        airStatus(episode.airDate, today) === "aired",
    )
    .sort(
      (a, b) =>
        a.seasonNumber - b.seasonNumber || a.episodeNumber - b.episodeNumber,
    );
}

/** One season's progress, as the show page's season rows draw it. */
export type SeasonProgress = {
  seasonNumber: number;
  /** Watched episodes: aired ones for a regular season, every watched special for season 0. */
  watched: number;
  /** Aired episodes of a regular season (at least 1); null for season 0, whose list the server never reads. */
  aired: number | null;
};

/**
 * Per season progress for the show page's season rows (prompts/media-detail-redesign.md,
 * decision 13). A regular season counts exactly what `showProgress` counts
 * for it (aired regular episodes, matched by id, each id once), so the
 * seasons always sum to the show's numbers; a season with nothing aired is
 * left out rather than reported as 0 of 0 (AGENTS.md section 9). Specials
 * count toward no progress (AGENTS.md section 7), so season 0 reports only
 * how many the user watched, from their own rows, and only when that is at
 * least one.
 *
 * @param episodes The show's regular episodes, from `getShowEpisodes(...).episodes`.
 * @param watchedEpisodeIds The user's watched episode ids for this show.
 * @param watchedSpecials How many of the user's season 0 rows are watched.
 * @param today `requestTodayUtc()`, read once per request, outside any cache.
 */
export function seasonProgress(
  episodes: readonly ProgressEpisode[],
  watchedEpisodeIds: ReadonlySet<number>,
  watchedSpecials: number,
  today: string,
): SeasonProgress[] {
  const bySeason = new Map<number, { watched: number; aired: number }>();
  const seen = new Set<number>();
  for (const episode of eligibleEpisodes(episodes, today)) {
    if (seen.has(episode.id)) continue;
    seen.add(episode.id);
    const season = bySeason.get(episode.seasonNumber) ?? {
      watched: 0,
      aired: 0,
    };
    season.aired += 1;
    if (watchedEpisodeIds.has(episode.id)) season.watched += 1;
    bySeason.set(episode.seasonNumber, season);
  }

  const seasons: SeasonProgress[] = [...bySeason]
    .sort(([a], [b]) => a - b)
    .map(([seasonNumber, season]) => ({ seasonNumber, ...season }));
  return watchedSpecials > 0
    ? [{ seasonNumber: 0, watched: watchedSpecials, aired: null }, ...seasons]
    : seasons;
}
