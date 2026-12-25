import "server-only";

import { v1FollowOkSchema } from "@bestats/core/api/v1/people";
import type { FollowError } from "@bestats/core/people/follow";

import { classifyFollowError } from "@/lib/auth/supabase-error";
import type { TrackingDeps } from "@/lib/tracking/commands/run";

/**
 * The actions behind `/api/v1/me/following`, `/me/follow-requests`,
 * `/me/followers` (spec 0046) and `/me/blocked` (spec 0047), beside the other profile commands. Every rule is
 * the database's (spec 0042): each function takes the caller from the token,
 * locks both people and decides, so `userId` only names the other side of the
 * caller's own relation (AGENTS.md section 11). None throws or logs.
 */

type Refused = { ok: false; error: FollowError };

type FollowResult = { ok: true; follow: "following" | "requested" } | Refused;

type ActionResult = { ok: true } | Refused;

/**
 * Follows someone, or asks to. Which one it became is the database's answer,
 * read after its locks, never a guess from a visibility seen earlier (AC-2).
 */
export async function followCommand(
  deps: TrackingDeps,
  userId: string,
): Promise<FollowResult> {
  try {
    const supabase = await deps.getClient();
    const { data, error } = await supabase.rpc("follow_user", {
      p_user_id: userId,
    });
    if (error) return { ok: false, error: classifyFollowError(error) };
    return v1FollowOkSchema.parse({ ok: true, follow: data });
  } catch {
    return { ok: false, error: "unexpected" };
  }
}

/** Ends the caller's follow or request, whichever it is. */
export function unfollowCommand(deps: TrackingDeps, userId: string) {
  return act(deps, "unfollow_user", userId);
}

/** Lets a waiting request in; one approved already is a success. */
export function approveCommand(deps: TrackingDeps, userId: string) {
  return answer(deps, "approve_follow", userId);
}

/** Turns a waiting request down, without telling its sender. */
export function declineCommand(deps: TrackingDeps, userId: string) {
  return answer(deps, "decline_follow", userId);
}

/** Removes an approved follower; anyone else is left as they were. */
export function removeFollowerCommand(deps: TrackingDeps, userId: string) {
  return act(deps, "remove_follower", userId);
}

/**
 * Blocks someone, which ends every follow and request between the two. Anyone
 * the caller cannot find, themselves included, is `not_found` (spec 0047, AC-7).
 */
export function blockCommand(deps: TrackingDeps, userId: string) {
  return act(deps, "block_user", userId);
}

/** Ends the caller's own block. It brings no follow back (spec 0047, AC-9). */
export function unblockCommand(deps: TrackingDeps, userId: string) {
  return act(deps, "unblock_user", userId);
}

/**
 * An answer to a request that is not waiting any more is `request_gone`, a
 * reason of its own, since the person who was asked may know that (AC-11). The
 * sender's side never gets it.
 */
async function answer(
  deps: TrackingDeps,
  action: "approve_follow" | "decline_follow",
  userId: string,
): Promise<ActionResult> {
  const result = await act(deps, action, userId);
  return !result.ok && result.error === "not_found"
    ? { ok: false, error: "request_gone" }
    : result;
}

async function act(
  deps: TrackingDeps,
  action:
    | "unfollow_user"
    | "approve_follow"
    | "decline_follow"
    | "remove_follower"
    | "block_user"
    | "unblock_user",
  userId: string,
): Promise<ActionResult> {
  try {
    const supabase = await deps.getClient();
    const { error } = await supabase.rpc(action, { p_user_id: userId });
    return error
      ? { ok: false, error: classifyFollowError(error) }
      : { ok: true };
  } catch {
    return { ok: false, error: "unexpected" };
  }
}
