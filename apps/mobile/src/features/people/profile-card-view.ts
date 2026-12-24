import type { V1ProfileLibraryEntry } from "@bestats/core/api/v1/people";
import type { LibraryPageKey } from "@bestats/core/catalog/library-list";
import { PROFILE_PAGE_COPY } from "@bestats/core/people/profile-page";
import {
  LIBRARY_CARD_MESSAGES,
  NEXT_EPISODE_MESSAGES,
} from "@bestats/core/tracking/messages";
import {
  type CardFace,
  type CardPill,
  gameFace,
  movieFace,
  personalBadge,
  showFace,
} from "@/features/cards/card-face";

/** What a card on a profile's library page shows. */
export type ProfileCardView = {
  kind: "title" | "missing" | "failed";
  name: string;
  imageUrl: string | null;
  face: CardFace;
  /** An Upcoming show's episode, under the name since its pill holds the date. */
  episodeLine: string | null;
};

/**
 * A profile card as spec 0044's Card faces table draws it: the pill your own
 * Library shows on the same page, from the same functions, and only the
 * owner's score. The faces are handed no community rating, so none can show
 * (AC-7), and the entry carries no time of the owner's to show (AC-8).
 *
 * A failed card keeps the score, since the person's history stays visible
 * while the catalog is down (AGENTS.md section 12); one the catalog no longer
 * has shows neither.
 *
 * @param own The viewer's own profile, whose scores are "Your score".
 */
export function profileCardView(
  entry: V1ProfileLibraryEntry,
  page: LibraryPageKey,
  own: boolean,
): ProfileCardView {
  const base = { imageUrl: null, episodeLine: null };
  if (entry.card?.kind === "missing") {
    return {
      ...base,
      kind: "missing",
      name: PROFILE_PAGE_COPY.missingTitle,
      face: { badge: null, pill: null },
    };
  }
  const isShow = entry.type === "tv";
  const badge = personalBadge(entry.rating, whose(own, isShow), isShow);
  if (entry.card === null) {
    return {
      ...base,
      kind: "failed",
      name: LIBRARY_CARD_MESSAGES.failed,
      face: { badge, pill: null },
    };
  }
  return {
    kind: "title",
    name: entry.card.name,
    imageUrl:
      "coverUrl" in entry.card ? entry.card.coverUrl : entry.card.posterUrl,
    face: { badge, pill: pillOf(entry, page) },
    episodeLine: episodeLineOf(entry),
  };
}

function whose(own: boolean, isShow: boolean): string {
  if (isShow) {
    return own
      ? LIBRARY_CARD_MESSAGES.yourShowRating
      : PROFILE_PAGE_COPY.theirShowRating;
  }
  return own ? LIBRARY_CARD_MESSAGES.yourScore : PROFILE_PAGE_COPY.theirScore;
}

function pillOf(
  entry: V1ProfileLibraryEntry,
  page: LibraryPageKey,
): CardPill | null {
  if (entry.card?.kind !== "title") return null;
  if (entry.type === "tv") return showFace(entry.card.place, null, null).pill;
  const facts = { communityRating: null, releaseDate: entry.card.releaseDate };
  return entry.type === "movie"
    ? movieFace(page, facts, null).pill
    : gameFace(page, facts, null).pill;
}

function episodeLineOf(entry: V1ProfileLibraryEntry): string | null {
  if (entry.type !== "tv" || entry.card?.kind !== "title") return null;
  const { place } = entry.card;
  return place.page === "upcoming" && place.next
    ? NEXT_EPISODE_MESSAGES.pill(place.next.season, place.next.episode)
    : null;
}
