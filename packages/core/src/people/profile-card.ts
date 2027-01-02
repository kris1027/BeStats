import type { V1ProfileCounts } from "../api/v1/people";
import { type VisibilityOption, visibilityOption } from "../auth/messages";
import { formatCountFull } from "../format";

/**
 * The words of the profile card (spec 0045); a profile page shares its count
 * labels and keeps its own words in `profile-page.ts`. The
 * visible labels are one word each because four cells share a row; the spoken
 * sentence (`profileCardSummary`) says what each count means in full.
 */
export const PROFILE_CARD_COPY = {
  notShared: "Not shared yet",
  loading: "Loading counts",
  failed: "Couldn't load your counts",
  empty: "Mark what you watch and play to fill this in",
  followers: "Followers",
  following: "Following",
  movies: "Movies",
  episodes: "Episodes",
  shows: "Shows",
  games: "Games",
} as const;

/**
 * The badge's words (spec 0045, AC-3). A stored `private` that nobody chose is
 * "Not shared yet", since such a profile cannot be found at all (AGENTS.md
 * section 7).
 */
export function profileBadge(profile: {
  visibility: VisibilityOption["value"];
  visibilityChosen: boolean;
}): string {
  return profile.visibilityChosen
    ? visibilityOption(profile.visibility).label
    : PROFILE_CARD_COPY.notShared;
}

/**
 * What a profile's counts are doing: on their way, refused, or here. A refusal
 * may carry its own words in place of `PROFILE_CARD_COPY.failed`, such as the
 * app needing an update (spec 0048, AC-8).
 */
export type ProfileCountsState =
  | { kind: "loading" }
  | { kind: "error"; message?: string }
  | { kind: "ready"; counts: V1ProfileCounts };

/**
 * Whether someone has tracked nothing at all, so a card can say how to start
 * (spec 0045, AC-5). Follows do not count: a person can follow others and
 * still have nothing marked.
 */
export function hasTrackedNothing(counts: V1ProfileCounts): boolean {
  return (
    counts.moviesWatched === 0 &&
    counts.episodesWatched === 0 &&
    counts.showsTracked === 0 &&
    counts.gamesFinished === 0
  );
}

/** Each count's spoken noun, one and many, in the order the card shows them. */
const SPOKEN_COUNTS: readonly [
  key: keyof V1ProfileCounts,
  one: string,
  many: string,
][] = [
  ["followerCount", "follower", "followers"],
  ["followingCount", "following", "following"],
  ["moviesWatched", "movie watched", "movies watched"],
  ["episodesWatched", "episode watched", "episodes watched"],
  ["showsTracked", "show tracked", "shows tracked"],
  ["gamesFinished", "game finished", "games finished"],
];

/**
 * The counts as they are heard, whole numbers with singular and plural. A
 * private profile carries no tracking counts, so an absent one is left out,
 * never read as zero (spec 0044, AC-9; AGENTS.md section 11).
 */
export function spokenCounts(counts: Partial<V1ProfileCounts>): string[] {
  return SPOKEN_COUNTS.flatMap(([key, one, many]) => {
    const value = counts[key];
    return value === undefined
      ? []
      : [`${formatCountFull(value)} ${value === 1 ? one : many}`];
  });
}

/**
 * The card as one sentence for a screen reader (spec 0045, AC-9), so it is
 * heard once instead of as eight stops. Counts are read whole, never compact,
 * and a refused read says so rather than reading zeros (AGENTS.md section 11).
 */
export function profileCardSummary(card: {
  username: string;
  badge: string;
  state: ProfileCountsState;
}): string {
  const { state } = card;
  const rest =
    state.kind === "loading"
      ? [PROFILE_CARD_COPY.loading]
      : state.kind === "error"
        ? [state.message ?? PROFILE_CARD_COPY.failed]
        : spokenCounts(state.counts);
  return [card.username, card.badge, ...rest].join(", ");
}
