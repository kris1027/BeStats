import type { V1PersonProfile } from "../api/v1/people";
import { visibilityOption } from "../auth/messages";
import type { LibraryType } from "../catalog/media-type";
import { mediaNoun } from "../search/count";
import { BLOCK_COPY, FOLLOW_COPY } from "./follow";
import { spokenCounts } from "./profile-card";

/**
 * The words of Search's People segment (spec 0044, AC-1 to AC-3). Every reason
 * a name shows nobody reads the same `notFound`, since saying which one would
 * tell a stranger that an account exists (AGENTS.md section 7).
 */
export const PEOPLE_SEARCH_COPY = {
  /** The switch's name for a screen reader, which People made more than media. */
  switchLabel: "Search in",
  segment: "People",
  placeholder: "Find people by exact username",
  promptTitle: "Find people",
  promptDescription: "Type someone's exact username.",
  signedOutTitle: "Sign in to find people",
  signedOutDescription: "Profiles show to signed in people only.",
  loading: "Looking up this username",
  notFound: "No one with that username",
  you: "You",
  /**
   * The hourly cap's own line, not the shared `rate_limited` one, which says
   * a minute (spec 0044, AC-15).
   */
  limitReached: "Too many lookups. Try again in a while.",
  failedTitle: "Couldn't load this profile",
  failedDescription: "Something went wrong. Try again in a moment.",
} as const;

/** The words of a profile page and its library cards (spec 0044). */
export const PROFILE_PAGE_COPY = {
  title: "Profile",
  loading: "Loading profile",
  private: "This profile is private",
  requestSent: "Request sent",
  blocked: "You blocked this person",
  empty: "Nothing here yet",
  /** A title the catalog no longer has. It opens nothing and has no score. */
  missingTitle: "Title unavailable",
  listFailedTitle: "Couldn't load this list",
  listFailed: "This list didn't load. Try again in a moment.",
  /** The 500 title ceiling's note, without the "your" of the Library tab. */
  checked: (limit: number, type: LibraryType) =>
    `Checked the ${limit} most recent ${mediaNoun(type)}`,
  /** Whose score a card's badge is, for a screen reader (AGENTS.md section 9). */
  theirScore: "Their score",
  theirShowRating: "Their show rating",
  /** What tapping the profile card in Account does. */
  opensOwn: "Opens your profile",
} as const;

/**
 * The header's badge, or none for someone the viewer blocked, since the panel
 * under the header already says so.
 */
export function personBadge(profile: V1PersonProfile): string | null {
  return profile.access === "blocked_by_you"
    ? null
    : visibilityOption(profile.visibility).label;
}

/**
 * "Follows you" for the header, or null (spec 0046, AC-7). A request that waits
 * is not a follow; the request panel says that one.
 */
export function followsYou(profile: V1PersonProfile): string | null {
  return profile.access !== "blocked_by_you" &&
    profile.theirFollow === "following"
    ? FOLLOW_COPY.followsYou
    : null;
}

/**
 * A profile's header, and its counts where the viewer may see them, as one
 * sentence for a screen reader, like Account's card (spec 0045, AC-9). It
 * names only what the view shows: a private profile has follow counts alone,
 * and a blocked one only its name (AC-9, AC-10).
 */
export function personSummary(profile: V1PersonProfile): string {
  if (profile.access === "blocked_by_you") return profile.username;
  return [
    profile.username,
    visibilityOption(profile.visibility).label,
    followsYou(profile),
    ...spokenCounts(profile),
  ]
    .filter(Boolean)
    .join(", ");
}

/** A result row's badge, which names a block, unlike the header's (spec 0047, AC-12). */
export function personRowBadge(profile: V1PersonProfile): string {
  return personBadge(profile) ?? BLOCK_COPY.blocked;
}

/** A result row as it is heard: "anna, Public", with "You" on your own. */
export function personRowLabel(profile: V1PersonProfile): string {
  return [
    profile.username,
    personRowBadge(profile),
    profile.access === "self" ? PEOPLE_SEARCH_COPY.you : null,
  ]
    .filter(Boolean)
    .join(", ");
}
