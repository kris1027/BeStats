/**
 * The rules and words of following (spec 0046), shared by the server's
 * refusals and the app's screens so both say the same thing.
 */

/**
 * Why a follow action was refused. None of them ever says "declined": a
 * decline is silent, so nothing on the sender's side may carry one (AGENTS.md
 * section 7). `request_gone` reaches only the person who was asked.
 */
export type FollowError =
  | "not_found"
  | "profile_not_ready"
  | "blocked_by_you"
  | "follow_limit_reached"
  | "request_gone"
  | "unexpected";

/** Said when nothing more exact is known. */
const FAILED = "Something went wrong. Try again.";

/** Said to the person who was asked, when the request is not there to answer. */
const GONE = "This request is no longer waiting.";

/** Said when a follow or a block names someone who cannot be found. */
const NOT_FOUND = "We couldn't find that person.";

/**
 * The English line each refusal answers with. The limit has its own, since the
 * shared `rate_limited` line promises a minute (spec 0046, AC-6).
 */
export const FOLLOW_ERROR_MESSAGES: Record<FollowError, string> = {
  not_found: NOT_FOUND,
  profile_not_ready: FAILED,
  blocked_by_you: "You blocked this person.",
  follow_limit_reached:
    "You've reached the limit of 100 new follows in 24 hours. Try again later.",
  request_gone: GONE,
  unexpected: FAILED,
};

/** The words of the button, the request panel, the lists and their questions. */
export const FOLLOW_COPY = {
  requests: "Follow requests",
  followers: "Followers",
  following: "Following",
  requested: "Requested",
  followsYou: "Follows you",
  approve: "Approve",
  decline: "Decline",
  remove: "Remove",
  unfollow: "Unfollow",
  cancel: "Cancel",
  noUsername: "Choose a username in Account first.",
  failed: FAILED,
  gone: GONE,
  segments: "People you follow",
  loading: "Loading people",
  listFailedTitle: "Couldn't load this list",
  listFailed: "This list didn't load. Try again in a moment.",
  signedOutTitle: "Sign in to see your people",
  signedOutDescription: "Your followers and requests show only to you.",
  emptyRequests: "No follow requests",
  emptyFollowers: "No followers yet",
  emptyFollowing: "You don't follow anyone yet",
  emptyRequested: "No requests waiting for an answer",
  /** Follow or Unblock while a write runs, still naming the person. */
  savingSpoken: (name: string) => `Saving, ${name}`,
  asked: (name: string) => `${name} asked to follow you`,
  approveSpoken: (name: string) => `Approve ${name}'s request`,
  declineSpoken: (name: string) => `Decline ${name}'s request`,
  removeSpoken: (name: string) => `Remove ${name}`,
  unfollowSpoken: (name: string) => `Unfollow ${name}`,
  cancelSpoken: (name: string) => `Cancel your request to ${name}`,
  /** Said aloud once confirmed, since the row or panel they were on is gone. */
  approvedSpoken: (name: string) => `Approved ${name}'s request`,
  declinedSpoken: (name: string) => `Declined ${name}'s request`,
  removedSpoken: (name: string) => `Removed ${name}`,
  unfollowedSpoken: (name: string) => `Unfollowed ${name}`,
  canceledSpoken: (name: string) => `Canceled your request to ${name}`,
  /** Account's row as it is heard: "Follow requests, 3 waiting". */
  requestsSpoken: (waiting: number): string =>
    waiting > 0
      ? `${FOLLOW_COPY.requests}, ${waiting} waiting`
      : FOLLOW_COPY.requests,
} as const;

/**
 * The follow button for each state, as it reads, as it is heard, and what a
 * tap does. `none` needs no hint, since the word is the action.
 */
export const FOLLOW_BUTTON = {
  none: { label: "Follow", spoken: (name: string) => `Follow ${name}` },
  requested: {
    label: "Requested",
    spoken: (name: string) => `Requested, ${name}`,
    hint: "Cancels your request",
  },
  following: {
    label: "Following",
    spoken: (name: string) => `Following ${name}`,
    hint: "Unfollows",
  },
} as const satisfies Record<
  "none" | "requested" | "following",
  { label: string; spoken: (name: string) => string; hint?: string }
>;

/** A question the platform's dialog asks before an action nobody can undo. */
export type FollowQuestion = { title: string; body: string; confirm: string };

/**
 * The questions (spec 0046, AC-3, AC-10). The list cannot say who is private,
 * so its Unfollow is worded to be true for both.
 */
export const FOLLOW_QUESTIONS = {
  unfollowPrivate: (name: string): FollowQuestion => ({
    title: `Unfollow ${name}?`,
    body: "You'll lose access to their library and must ask again.",
    confirm: FOLLOW_COPY.unfollow,
  }),
  unfollowListed: (name: string): FollowQuestion => ({
    title: `Unfollow ${name}?`,
    body: "If their profile is private, you'll need to ask again.",
    confirm: FOLLOW_COPY.unfollow,
  }),
  decline: (name: string): FollowQuestion => ({
    title: `Decline ${name}'s request?`,
    body: "You can't undo this. They won't be told.",
    confirm: FOLLOW_COPY.decline,
  }),
  remove: (name: string): FollowQuestion => ({
    title: `Remove ${name} as a follower?`,
    body: "They won't be told. If your profile is public, they can still see it and follow you again.",
    confirm: FOLLOW_COPY.remove,
  }),
} as const;

/**
 * The words of blocking and the menu it sits in (spec 0047, Copy). None of them
 * ever reaches the person who was blocked (AGENTS.md section 7).
 */
export const BLOCK_COPY = {
  /** The "..." button, which has no word of its own to read. */
  menuSpoken: (name: string) => `More actions for ${name}`,
  block: "Block",
  unblock: "Unblock",
  unblockSpoken: (name: string) => `Unblock ${name}`,
  /** Said aloud once the server confirms, as `FOLLOW_COPY`'s are. */
  blockedSpoken: (name: string) => `Blocked ${name}`,
  unblockedSpoken: (name: string) => `Unblocked ${name}`,
  /** Account's row, the screen's title and Search's badge. */
  blocked: "Blocked",
  empty: "You haven't blocked anyone",
  /** A block answered 404, in a list, which has no page that changes. */
  notFound: NOT_FOUND,
} as const;

/**
 * Both ask first (spec 0047, AC-3, AC-8): a block ends follows that never come
 * back, and an unblock lets the person find the caller again.
 */
export const BLOCK_QUESTIONS = {
  block: (name: string): FollowQuestion => ({
    title: `Block ${name}?`,
    body: "They won't be able to find your profile or follow you, and any follow between you ends. They won't be told.",
    confirm: BLOCK_COPY.block,
  }),
  unblock: (name: string): FollowQuestion => ({
    title: `Unblock ${name}?`,
    body: "They'll be able to find your profile again. Follows that ended won't come back.",
    confirm: BLOCK_COPY.unblock,
  }),
} as const;

/**
 * The Account tab's badge (spec 0046, AC-14): the waiting count, "99+" above
 * 99, and null when there is nothing to show or no answer yet.
 */
export function followBadge(waiting: number | undefined): string | null {
  if (!waiting) return null;
  return waiting > 99 ? "99+" : String(waiting);
}
