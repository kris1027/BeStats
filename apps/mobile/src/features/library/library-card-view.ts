import type { V1LibraryEntry } from "@bestats/core/api/v1/library";
import { gameDateLine } from "@bestats/core/catalog/library-card";
import type { LibraryPageKey } from "@bestats/core/catalog/library-list";
import { CATALOG_SOURCES } from "@bestats/core/catalog/media-type";
import {
  LIBRARY_CARD_MESSAGES,
  NEXT_EPISODE_MESSAGES,
  WATCHED_SHOW_LABELS,
} from "@bestats/core/tracking/messages";
import type { EpisodePlace } from "@bestats/core/tv/library-page";

import {
  type CardBadge,
  type CardPill,
  gameFace,
  movieFace,
  showFace,
} from "@/features/cards/card-face";

/**
 * Everything a library card shows, worked out from the server's entry
 * alone, so the app adds no data the server did not send (AGENTS.md
 * section 14).
 */
export type LibraryCardView =
  | {
      kind: "title";
      name: string;
      imageUrl: string | null;
      badge: CardBadge | null;
      pill: CardPill | null;
      meta: string | null;
      /**
       * Up next only: the episode whose name the card reads from its season,
       * as the web's `NextEpisodeName` does (prompts/mobile-look-verify-extras.md at v0.0.105,
       * decision 3).
       */
      next?: EpisodePlace;
      /**
       * Upcoming shows only: the episode under the name, since its pill has
       * room for the date alone (prompts/mobile-date-pill-visible.md at v0.0.105,
       * decisions 1 and 2). The pill's label already speaks it.
       */
      episodeLine?: string;
    }
  /** The catalog no longer has the title: no page to open. */
  | { kind: "missing"; name: string }
  /** The catalog read failed for a stored title: the history still shows. */
  | { kind: "failed"; name: string };

/** The text a failed card shows in place of a name it could not read. */
export const FAILED_CARD_NAME = LIBRARY_CARD_MESSAGES.failed;

/**
 * A library card as the web's cards draw it on each page. The badge and pill
 * are `card-face.ts`'s, which the catalog cards draw too, so a title shows
 * one face everywhere (prompts/mobile-card-parity.md): the badge per page
 * is core's `libraryCardBadge`, the date pills' words come from core's
 * `releasePillText` and `upcomingEpisodePill`, and a game's month line from
 * core's `gameDateLine`, the same rules the web reads
 * (prompts/mobile-library-review-fixes.md at v0.0.105), so the app adds no data the server
 * did not send (AGENTS.md section 14; apps/mobile/AGENTS.md, BeStats rules).
 * One layout differs: an Upcoming show splits core's pill into the date and
 * the episode:
 *
 * - Movies: Watchlist the TMDB rating; Coming soon the release date; Watched
 *   the user's score when there is one.
 * - Shows: the calculated show rating on every page once a season is
 *   rated, else the TMDB rating; Up next the next episode; Upcoming the air date, or Date TBA,
 *   with the next episode under the name, unlike the web's one pill, which a
 *   three column card cuts short; Watched Finished or Caught up.
 * - Games: Coming soon and Want to play the IGDB rating, Coming soon also the
 *   release date; Playing and Finished the user's score, else the IGDB
 *   rating, and the Started or Finished month.
 *
 * Dates are UTC days (AGENTS.md section 9).
 *
 * @param page The page key core resolved for the shown route.
 */
export function libraryCardView(
  entry: V1LibraryEntry,
  page: LibraryPageKey,
): LibraryCardView {
  if (entry.card === null) return { kind: "failed", name: FAILED_CARD_NAME };
  if (entry.card.kind === "missing") {
    return {
      kind: "missing",
      name: LIBRARY_CARD_MESSAGES.missing(CATALOG_SOURCES[entry.type]),
    };
  }

  if (entry.type === "movie") {
    const card = entry.card;
    return {
      kind: "title",
      name: card.name,
      imageUrl: card.posterUrl,
      ...movieFace(
        page,
        { communityRating: card.tmdbRating, releaseDate: card.releaseDate },
        entry.user.rating,
      ),
      meta: null,
    };
  }

  if (entry.type === "game") {
    const card = entry.card;
    return {
      kind: "title",
      name: card.name,
      imageUrl: card.coverUrl,
      ...gameFace(page, card, entry.user.rating),
      meta: gameDateLine(page, card),
    };
  }

  const card = entry.card;
  const place = card.place;
  const base = {
    kind: "title" as const,
    name: card.name,
    imageUrl: card.posterUrl,
    ...showFace(place, entry.user.showRating, card.tmdbRating),
  };
  if (place.page === "watchlist") {
    return { ...base, meta: null, next: place.next };
  }
  if (place.page === "upcoming") {
    return {
      ...base,
      meta: null,
      episodeLine: place.next
        ? NEXT_EPISODE_MESSAGES.pill(place.next.season, place.next.episode)
        : undefined,
    };
  }
  return { ...base, meta: WATCHED_SHOW_LABELS[place.label] };
}
