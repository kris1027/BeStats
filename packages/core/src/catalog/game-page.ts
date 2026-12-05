import type {
  GameStatus,
  GameTrackingState,
  StartedGameStatus,
} from "../tracking/types";
import type { LibraryList, LibraryPageKey } from "./library-list";
import { isMovieReleased, movieReleaseNote } from "./movie-page";

/**
 * Whether a game can be Playing, Finished or scored yet (`AGENTS.md`
 * "Games", spec 0026, AC-8, AC-9).
 *
 * The movie rule exactly, so a game and a movie flip on the same UTC day: out
 * from the UTC day of IGDB's `first_release_date`, and a missing date counts
 * as not released. It delegates rather than copies, so the two can never
 * drift, and G5 and G8 reuse it for the library and the cards.
 *
 * @param releaseDate `Game.releaseDate`, the UTC day of IGDB's
 * `first_release_date` (spec 0023).
 * @param today The UTC day, read once: `requestTodayUtc()` in a render,
 * `todayUtc(new Date())` in a tracking command.
 */
export function isGameReleased(
  releaseDate: string | null,
  today: string,
): boolean {
  return isMovieReleased(releaseDate, today);
}

/**
 * The line an unreleased game shows under its status pills: "Releases Oct
 * 24, 2026", or "Release date to be announced" with no date. The movie
 * page's copy, so the two read alike.
 *
 * @param releaseDate `Game.releaseDate`.
 */
export function gameReleaseNote(releaseDate: string | null): string {
  return movieReleaseNote(releaseDate);
}

/**
 * What a game card shows of its stored row (spec 0030, AC-2, AC-6, AC-7),
 * read straight from the status, so a card always names the library tab the
 * game is on (AC-8): no row is no status, Want to play carries whether the
 * game is still to come (for the release pill), and Playing or Finished
 * carry the score for the badge.
 *
 * @param state The stored state, or undefined when the user has no row.
 * @param releaseDate The IGDB release date already on the card.
 * @param today `requestTodayUtc()`, read once per request.
 */
export function gameCardStatus(
  state: GameTrackingState | undefined,
  releaseDate: string | null,
  today: string,
): GameCardStatus | null {
  if (state === undefined || state.status === null) return null;
  if (state.status === "want_to_play") {
    return {
      status: "want_to_play",
      unreleased: !isGameReleased(releaseDate, today),
    };
  }
  return { status: state.status, rating: state.rating };
}

/** A game card's stored state, from `gameCardStatus`. */
export type GameCardStatus =
  | { status: "want_to_play"; unreleased: boolean }
  | { status: StartedGameStatus; rating: number | null };

/**
 * Which stored status each library list holds on the games tab (spec 0027,
 * tab mapping): the one place the list to status pairing is written. The
 * web's tab reads (`GAME_LIBRARY_TABS`) and `gameCardPage` both read it, so
 * a game's card and its library tab never disagree (packages/core/AGENTS.md,
 * a rule lives in one package; AGENTS.md section 9).
 */
export const GAME_LIST_STATUS = {
  watchlist: "want_to_play",
  upcoming: "playing",
  watched: "finished",
} as const satisfies Record<LibraryList, GameStatus>;

/**
 * The library page a game card's status puts it on, so a catalog card draws
 * what that page's card draws (AGENTS.md section 9, every listed game sits on
 * exactly one page): the list `GAME_LIST_STATUS` pairs with the status, with
 * Want to play split on the release gate into Coming soon and Want to play,
 * as the library's Want to play tab splits it. No status is on no page.
 *
 * @param card `gameCardStatus`'s answer.
 */
export function gameCardPage(
  card: GameCardStatus | null,
): LibraryPageKey | null {
  if (card === null) return null;
  if (card.status === "want_to_play" && card.unreleased) return "coming-soon";
  const lists = Object.keys(GAME_LIST_STATUS) as LibraryList[];
  return lists.find((list) => GAME_LIST_STATUS[list] === card.status) ?? null;
}
