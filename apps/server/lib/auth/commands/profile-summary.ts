import "server-only";

import type { V1ProfileSummary } from "@bestats/core/api/v1/people";
import { z } from "zod";

import type { TrackingDeps } from "@/lib/tracking/commands/run";

const count = z.number().int().nonnegative();

/**
 * The `my_profile()` row as this read needs it. The type generator marks every
 * column of a function never null, so the row is checked here: anything but
 * the caller's own view with all six counts is a failure, never a guessed zero
 * (spec 0045, API surface).
 */
const ownProfileRowSchema = z.object({
  access: z.literal("self"),
  follower_count: count,
  following_count: count,
  movies_watched: count,
  episodes_watched: count,
  shows_tracked: count,
  games_finished: count,
});

/**
 * Reads the caller's own counts through `my_profile()`, which takes no argument
 * and finds the caller from the token, so no other row is reachable (AGENTS.md
 * section 11). A null `summary` means no profile row yet, kept apart from a
 * failed read. Neither throws nor logs, like the commands beside it.
 */
export async function readProfileSummary(
  deps: TrackingDeps,
): Promise<{ ok: true; summary: V1ProfileSummary | null } | { ok: false }> {
  try {
    const supabase = await deps.getClient();
    const { data, error } = await supabase.rpc("my_profile").maybeSingle();
    if (error) return { ok: false };
    if (!data) return { ok: true, summary: null };
    const row = ownProfileRowSchema.safeParse(data);
    if (!row.success) return { ok: false };
    return {
      ok: true,
      summary: {
        followerCount: row.data.follower_count,
        followingCount: row.data.following_count,
        moviesWatched: row.data.movies_watched,
        episodesWatched: row.data.episodes_watched,
        showsTracked: row.data.shows_tracked,
        gamesFinished: row.data.games_finished,
      },
    };
  } catch {
    return { ok: false };
  }
}
