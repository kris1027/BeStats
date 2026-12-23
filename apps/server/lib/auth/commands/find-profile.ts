import "server-only";

import {
  type V1PersonProfile,
  v1PersonProfileSchema,
} from "@bestats/core/api/v1/people";

import type { TrackingDeps } from "@/lib/tracking/commands/run";

/** `find_profile` refused: 300 lookups already in this hour (spec 0044). */
const LOOKUP_LIMIT_REACHED = "BS009";

export type FindProfileResult =
  | { kind: "found"; profile: V1PersonProfile }
  | { kind: "not_found" }
  | { kind: "limit_reached" }
  | { kind: "failed" };

/**
 * Looks one person up by their exact username through `find_profile`, which
 * finds the caller from the token, decides what they may see and counts the
 * lookup (spec 0044, AC-14; AGENTS.md section 11). No row is one answer for a
 * name nobody has, a block and a profile whose owner has not chosen, so nothing
 * here can tell them apart.
 *
 * The type generator marks every column of a function never null, so the row is
 * parsed with core's schema: a count missing from a full view is a failure,
 * never a guessed zero. Neither throws nor logs, like the commands beside it.
 */
export async function findProfile(
  deps: TrackingDeps,
  username: string,
): Promise<FindProfileResult> {
  try {
    const supabase = await deps.getClient();
    const { data, error } = await supabase
      .rpc("find_profile", { p_username: username })
      .maybeSingle();
    if (error) {
      return error.code === LOOKUP_LIMIT_REACHED
        ? { kind: "limit_reached" }
        : { kind: "failed" };
    }
    if (!data) return { kind: "not_found" };
    // The schema drops what a view does not hold, such as a limited row's null
    // counts.
    const profile = v1PersonProfileSchema.safeParse({
      userId: data.user_id,
      username: data.username,
      access: data.access,
      visibility: data.visibility,
      followerCount: data.follower_count,
      followingCount: data.following_count,
      myFollow: data.my_follow,
      theirFollow: data.their_follow,
      moviesWatched: data.movies_watched,
      episodesWatched: data.episodes_watched,
      showsTracked: data.shows_tracked,
      gamesFinished: data.games_finished,
    });
    return profile.success
      ? { kind: "found", profile: profile.data }
      : { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}
