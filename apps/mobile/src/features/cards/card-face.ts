import type { V1ShowPlace } from "@bestats/core/api/v1/titles";
import {
  type CardPillText,
  libraryCardBadge,
  releasePillText,
  upcomingEpisodePill,
} from "@bestats/core/catalog/library-card";
import type { LibraryPageKey } from "@bestats/core/catalog/library-list";
import type { LibraryType } from "@bestats/core/catalog/media-type";
import {
  formatCalculatedRating,
  formatPersonalScore,
  formatReleaseDate,
} from "@bestats/core/format";
import {
  LIBRARY_CARD_MESSAGES,
  NEXT_EPISODE_MESSAGES,
  UPCOMING_MESSAGES,
} from "@bestats/core/tracking/messages";

import {
  communityRatingLabel,
  formatCommunityRating,
} from "@/lib/community-rating";

/**
 * The badge in a card's top left corner: a community rating named by its
 * catalog (the red to green scale) or the user's own value (cyan), never both, so the two can
 * never be mistaken for each other (AGENTS.md section 9; spec 0033, AC-14).
 */
export type CardBadge = {
  tone: "community" | "personal";
  /** The score at full precision, which fills the ring (AGENTS.md section 9). */
  value: number;
  /** The score as printed: one decimal, or a personal score's integer. */
  text: string;
  /** What a screen reader says: the value with whose it is. */
  label: string;
};

/**
 * A pill over the poster's foot: a date, Date TBA or the next episode.
 * `nextEpisode` marks the Up next pill, which leads with the TV icon as the
 * web's `NextEpisodePill` does; a flag rather than the icon itself, so this
 * file stays free of views (prompts/mobile-look-verify-extras.md at v0.0.105, decision 4).
 * `isDate` marks a date or Date TBA, which must always show whole
 * (prompts/mobile-date-pill-visible.md at v0.0.105, decision 3).
 */
export type CardPill = {
  text: string;
  label: string;
  nextEpisode?: boolean;
  isDate: boolean;
};

/**
 * What a card draws over its poster: the corner badge and the foot pill.
 * The library cards and the catalog cards both build it here and draw it
 * with `CardOverlay`, so a title shows the same face wherever its card
 * appears (prompts/mobile-card-parity.md, decisions 2 and 3).
 */
export type CardFace = { badge: CardBadge | null; pill: CardPill | null };

/**
 * The catalog facts a movie or game face reads: the community rating (TMDB's
 * or IGDB's, never the user's; AGENTS.md section 9) and the release day.
 */
export type CardCatalogFacts = {
  communityRating: number | null;
  releaseDate: string | null;
};

/**
 * A face with nothing on it: a signed in card while its state is pending,
 * so it never shows a badge the user's state is about to replace
 * (prompts/mobile-card-parity.md, decision 6; AGENTS.md section 3).
 */
export const EMPTY_FACE: CardFace = { badge: null, pill: null };

/**
 * A core pill as a card draws it: Date TBA prints short and is heard in full.
 * Every card shares it, so two cards never print a different pill for the
 * same date (AGENTS.md section 9, UTC days).
 */
export function cardPill(pill: CardPillText): CardPill {
  const text = pill.kind === "tba" ? UPCOMING_MESSAGES.dateTba : pill.text;
  return { text, label: pill.label, isDate: true };
}

/**
 * The community badge: the ring on the red to green scale and the value, with the source
 * named in what a screen reader hears, so a game reads "IGDB community
 * rating" everywhere (AGENTS.md section 9). Printing the source too pushed
 * the value under a card's corner button (prompts/mobile-look-library.md at v0.0.105,
 * build deviations). Absent is not zero: no rating, no badge.
 */
export function communityBadge(
  type: LibraryType,
  value: number | null,
): CardBadge | null {
  const label = communityRatingLabel(type, value);
  return value === null || label === null
    ? null
    : {
        tone: "community",
        value,
        text: formatCommunityRating(value),
        label,
      };
}

/**
 * A person's own score in cyan. `whose` starts what a screen reader hears, so
 * a profile page can say "Their score" for the same ring (AGENTS.md section 9;
 * spec 0044, AC-7). A show's rating is calculated, so it prints one decimal.
 */
export function personalBadge(
  value: number | null,
  whose: string = LIBRARY_CARD_MESSAGES.yourScore,
  calculated = false,
): CardBadge | null {
  if (value === null) return null;
  const text = calculated
    ? formatCalculatedRating(value)
    : formatPersonalScore(value);
  return { tone: "personal", value, text, label: `${whose} ${text}` };
}

function releasePill(releaseDate: string | null): CardPill {
  return cardPill(releasePillText(formatReleaseDate(releaseDate)));
}

/**
 * A title on no library page: the community badge alone (AGENTS.md
 * section 9), and the row's own date pill, if the row has one, so a title
 * the user never added reads as the catalog row it came from.
 */
export function catalogFace(
  type: LibraryType,
  communityRating: number | null,
  datePill: CardPill | null = null,
): CardFace {
  return { badge: communityBadge(type, communityRating), pill: datePill };
}

/**
 * A movie on `page`: core's per page badge (`libraryCardBadge`), the TMDB
 * rating on Watchlist, the user's score on Watched (TMDB's while it has
 * none), nothing on Coming soon, whose pill is the release date. The table
 * lives in core so the web and the phone agree (AGENTS.md section 9).
 */
export function movieFace(
  page: LibraryPageKey,
  movie: CardCatalogFacts,
  score: number | null,
): CardFace {
  const badge = libraryCardBadge("movie", page);
  return {
    badge:
      badge === "community"
        ? communityBadge("movie", movie.communityRating)
        : badge === "personal-else-community"
          ? (personalBadge(score) ??
            communityBadge("movie", movie.communityRating))
          : null,
    pill: page === "upcoming" ? releasePill(movie.releaseDate) : null,
  };
}

/**
 * A game on `page`: the IGDB rating on Coming soon and Want to play, the
 * user's score else the IGDB rating on Playing and Finished, and the release
 * date pill on Coming soon (AGENTS.md section 9; section 7, the release
 * gate).
 */
export function gameFace(
  page: LibraryPageKey,
  game: CardCatalogFacts,
  score: number | null,
): CardFace {
  const rating = communityBadge("game", game.communityRating);
  return {
    badge:
      libraryCardBadge("game", page) === "personal-else-community"
        ? (personalBadge(score) ?? rating)
        : rating,
    pill: page === "coming-soon" ? releasePill(game.releaseDate) : null,
  };
}

/**
 * A tracked show where the server placed it: Up next the next episode,
 * Upcoming the air date or Date TBA (the episode goes under the name on a
 * library card, as a three column card cuts a longer pill short), and on
 * every page the calculated show rating at one decimal once a season is
 * rated, else TMDB's rating on the community scale (AGENTS.md section 9).
 */
export function showFace(
  place: V1ShowPlace,
  showRating: number | null,
  tmdbRating: number | null,
): CardFace {
  const badge: CardBadge | null =
    libraryCardBadge("tv", place.page) !== "show-rating-else-community"
      ? null
      : (personalBadge(
          showRating,
          LIBRARY_CARD_MESSAGES.yourShowRating,
          true,
        ) ?? communityBadge("tv", tmdbRating));
  if (place.page === "watchlist") {
    const { season, episode } = place.next;
    return {
      badge,
      pill: {
        text: NEXT_EPISODE_MESSAGES.pill(season, episode),
        label: NEXT_EPISODE_MESSAGES.accessible(season, episode),
        nextEpisode: true,
        isDate: false,
      },
    };
  }
  if (place.page === "upcoming") {
    const pill = upcomingEpisodePill(place.airDate, place.next);
    return {
      badge,
      // Core's dated text names the episode too; the card prints the date.
      pill: cardPill(
        pill.kind === "dated" ? { ...pill, text: pill.date } : pill,
      ),
    };
  }
  return { badge, pill: null };
}

/**
 * What a screen reader hears for a face, after the card's name: the pill
 * then the badge, each naming whose value it is, since tone alone tells a
 * listener nothing (AGENTS.md section 3, accessibility; section 9).
 */
export function faceWords(face: CardFace): string[] {
  return [face.pill?.label, face.badge?.label].filter((word): word is string =>
    Boolean(word),
  );
}
