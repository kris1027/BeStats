import { z } from "zod";

/**
 * The contracts of `/api/v1` for profiles as others see them (spec 0045).
 * Counts only: no time or date about a person ever joins them (AGENTS.md
 * section 7).
 */

/** A count can be zero, but a missing one is an error, never a guessed zero. */
export const v1CountSchema = z.number().int().nonnegative();

/**
 * The six counts of a full profile, by the rules of AGENTS.md section 9 as
 * `get_profile` counts them: approved follows only, specials left out of the
 * episodes, untracked shows' episodes included.
 */
export const v1ProfileCountsSchema = z.object({
  followerCount: v1CountSchema,
  followingCount: v1CountSchema,
  moviesWatched: v1CountSchema,
  episodesWatched: v1CountSchema,
  showsTracked: v1CountSchema,
  gamesFinished: v1CountSchema,
});

export type V1ProfileCounts = z.infer<typeof v1ProfileCountsSchema>;

/**
 * `GET /api/v1/me/profile/summary` (spec 0045, AC-10): the caller's own counts
 * for the card at the top of Account. The name and visibility stay on
 * `GET /me/profile`, so each value has one source.
 */
export const v1ProfileSummarySchema = v1ProfileCountsSchema;

export type V1ProfileSummary = z.infer<typeof v1ProfileSummarySchema>;
