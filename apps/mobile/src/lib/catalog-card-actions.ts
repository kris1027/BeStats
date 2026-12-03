import type {
  V1GameTitleState,
  V1MovieTitleState,
  V1ShowTitleState,
} from "@bestats/core/api/v1/titles";
import {
  gameCardPage,
  gameCardStatus,
  isGameReleased,
} from "@bestats/core/catalog/game-page";
import type { LibraryPageKey } from "@bestats/core/catalog/library-list";
import {
  isMovieReleased,
  movieCardStatus,
} from "@bestats/core/catalog/movie-page";
import {
  type GameIntent,
  isGameStatusHeldBack,
} from "@bestats/core/tracking/game-intent";
import { movieTrackingAvailability } from "@bestats/core/tracking/intent";
import { CATALOG_CARD_ACTION_LABELS } from "@bestats/core/tracking/messages";

import { type CardFace, gameFace, movieFace, showFace } from "./card-face";
import type { MovieWrite } from "./title-writes";

const MENU = CATALOG_CARD_ACTION_LABELS.menu;

/**
 * One action in a catalog card's long press menu
 * (prompts/mobile-look-card-actions.md, decision 2). `id` is stable per
 * action, for the menu's keys and the screen reader's custom actions;
 * `disabled` keeps it visible but off (decision 8); `destructive` marks a
 * removal, which offers Undo.
 */
export type CardMenuItem<TWrite> = {
  id: string;
  title: string;
  destructive: boolean;
  disabled: boolean;
  write: TWrite;
};

/**
 * A movie card's menu: Plan or Remove from plan, then Mark watched or Remove
 * watched mark. A movie is planned or watched, never both, so Plan on a
 * watched movie drops the mark and score with Undo (AGENTS.md section 7).
 * Mark watched follows core's release gate: before the release day (UTC) it
 * stays in the menu but off, unless a mark is already stored, which can be
 * removed. The server checks the gate again.
 */
export function movieCardMenu(
  state: V1MovieTitleState,
  releaseDate: string | null,
  today: string,
): CardMenuItem<MovieWrite>[] {
  const watched = state.watchedAt !== null;
  const { canMark } = movieTrackingAvailability(
    isMovieReleased(releaseDate, today),
    { watched, rating: state.rating },
  );
  return [
    {
      id: "plan",
      title: state.planned ? MENU.unplan : MENU.plan,
      destructive: state.planned,
      disabled: false,
      write: { kind: "watchlist", value: !state.planned, clears: "planned" },
    },
    {
      id: "watched",
      title: watched ? MENU.unmark : MENU.markWatched,
      destructive: watched,
      disabled: !canMark,
      write: watched
        ? { kind: "watched", value: false, clears: "unwatched" }
        : { kind: "watched", value: true },
    },
  ];
}

/**
 * The library page a catalog card's title sits on and the face that page
 * draws, so the card shows the same face and quick action as its library
 * card (prompts/mobile-card-parity.md).
 */
export type CardPlace = { page: LibraryPageKey; face: CardFace };

/**
 * A movie card's face where its library page puts it, the page placed by
 * core's `movieCardStatus` on the same UTC day as the library (AGENTS.md
 * section 9), so the card shows what the movie's library card shows
 * (prompts/mobile-card-parity.md, decisions 4 and 5). Null when the movie is
 * on no page: neither planned nor watched.
 */
export function movieCardFace(
  state: V1MovieTitleState,
  movie: { communityRating: number | null; releaseDate: string | null },
  today: string,
): CardPlace | null {
  const status = movieCardStatus(
    {
      inWatchlist: state.planned,
      watched: state.watchedAt !== null,
      rating: state.rating,
    },
    movie.releaseDate,
    today,
  );
  if (status === null) return null;
  return {
    page: status.page,
    face: movieFace(
      status.page,
      { tmdbRating: movie.communityRating, releaseDate: movie.releaseDate },
      state.rating,
    ),
  };
}

/**
 * A show card's menu: Track, or Stop tracking, which keeps every mark and
 * rating and offers Undo (AGENTS.md section 7, tracking and history are
 * separate).
 */
export function showCardMenu(state: V1ShowTitleState): CardMenuItem<boolean>[] {
  return [
    {
      id: "tracking",
      title: state.tracked ? MENU.stopTracking : MENU.track,
      destructive: state.tracked,
      disabled: false,
      write: !state.tracked,
    },
  ];
}

/**
 * A show card's face where the server placed it (`place`, from core's
 * `classifyShow` on the server, since library placement is the server's;
 * apps/mobile/AGENTS.md, BeStats rules). Null for a show on no page: not
 * tracked, or its catalog read failed.
 */
export function showCardFace(
  state: V1ShowTitleState,
  tmdbRating: number | null,
): CardPlace | null {
  return state.place
    ? {
        page: state.place.page,
        face: showFace(state.place, state.showRating, tmdbRating),
      }
    : null;
}

/**
 * A game card's menu, the web's bookmark: Want to play on a game not in the
 * list, and Remove from your games on one that is, whatever its status,
 * with Undo. Want to play is never held back by the release gate (AGENTS.md
 * section 7, games carry a status behind a release gate); if core ever holds
 * it back, it shows off rather than vanishing.
 */
export function gameCardMenu(
  state: V1GameTitleState,
  releaseDate: string | null,
  today: string,
): CardMenuItem<GameIntent>[] {
  if (state.status !== null) {
    return [
      {
        id: "status",
        title: MENU.removeGame,
        destructive: true,
        disabled: false,
        write: { kind: "status", value: null },
      },
    ];
  }
  return [
    {
      id: "status",
      title: MENU.wantToPlay,
      destructive: false,
      disabled: isGameStatusHeldBack(
        isGameReleased(releaseDate, today),
        null,
        "want_to_play",
      ),
      write: { kind: "status", value: "want_to_play" },
    },
  ];
}

/**
 * A game card's face on the library page its status puts it on, from core's
 * `gameCardStatus` and `gameCardPage` (AGENTS.md section 7, the release
 * gate). Null for a game with no status.
 */
export function gameCardFace(
  state: V1GameTitleState,
  game: { communityRating: number | null; releaseDate: string | null },
  today: string,
): CardPlace | null {
  const page = gameCardPage(gameCardStatus(state, game.releaseDate, today));
  return page === null
    ? null
    : { page, face: gameFace(page, game, state.rating) };
}
