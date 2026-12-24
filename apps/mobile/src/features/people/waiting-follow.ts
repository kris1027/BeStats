/**
 * The follow someone asked for before they had chosen who sees their profile
 * (spec 0046, AC-5), kept while the visibility sheet is open. In memory and for
 * one user only: it is taken or dropped the moment the profile has focus again,
 * and dropped at sign out, so it can never be sent for someone else (AGENTS.md
 * section 11).
 */
type WaitingFollow = {
  /** The signed in user who tapped Follow. */
  by: string;
  /** The person to follow. */
  userId: string;
};

let waiting: WaitingFollow | null = null;

/** Remembers the follow; a newer one replaces it. */
export function rememberFollow(follow: WaitingFollow): void {
  waiting = follow;
}

/**
 * Hands the follow over once, and forgets it either way.
 *
 * @returns True when this user asked to follow this person.
 */
export function takeWaitingFollow(follow: WaitingFollow): boolean {
  const mine = waiting?.by === follow.by && waiting.userId === follow.userId;
  waiting = null;
  return mine;
}

/** Drops it, on sign out. */
export function forgetWaitingFollow(): void {
  waiting = null;
}
