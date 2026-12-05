import type { ClearedOf } from "@bestats/core/api/v1/cleared";
import type { V1Library, V1LibraryEntry } from "@bestats/core/api/v1/library";
import type {
  LibraryPageKey,
  LibraryPath,
} from "@bestats/core/catalog/library-list";
import type { LibraryType } from "@bestats/core/catalog/media-type";
import {
  GAME_TRACKING_MESSAGES,
  GAME_UNDO_MESSAGES,
  LIBRARY_CARD_ACTION_LABELS,
  LIBRARY_MESSAGES,
  MISSING_SHOW_COPY,
  SHOW_TRACKING_COPY,
  SHOW_TRACKING_MESSAGES,
  TRACKING_MESSAGES,
  UNDO_EXPIRED_MESSAGES,
} from "@bestats/core/tracking/messages";
import { isStartedGame } from "@bestats/core/tracking/types";
import { type InfiniteData, useMutationState } from "@tanstack/react-query";
import { libraryKeys } from "@/features/library/library";
import { removeGame, restoreGame } from "@/features/tracking/games";
import {
  putMovieWatched,
  putMovieWatchlist,
  restoreMovie,
} from "@/features/tracking/movies";
import { restoreShowTracking, untrackShow } from "@/features/tracking/shows";
import { useTrackingWrite, useUndoToast } from "@/features/tracking/tracking";
import { PRIVATE_QUERY_ROOT } from "@/lib/query-client";
import { useToast } from "@/ui/toast";

/**
 * What a card's one quick action does, as the web's library card for the
 * same page offers it (prompts/mobile-card-quick-actions.md at v0.0.105, decision 1).
 */
export type CardActionKind =
  | "unplan_movie"
  | "unmark_movie"
  | "remove_game"
  | "stop_tracking";

/**
 * How the button looks: the outline bookmark that adds a title (catalog
 * cards only), the green Planned bookmark, the Watched mark or the X. Every
 * one sits bottom right (owner's choice, 2026-11-30).
 */
export type CardActionLook = "plan" | "planned" | "watched" | "remove";

export type CardAction = {
  kind: CardActionKind;
  look: CardActionLook;
  /** The web button's accessible name, word for word. */
  label: string;
};

/**
 * The name a card's button speaks: the title, or core's stand in when the
 * catalog no longer has it or its read failed, as the web's cards do.
 */
function cardName(entry: V1LibraryEntry, missing: string): string {
  return entry.card?.kind === "title" ? entry.card.name : missing;
}

/**
 * The quick action a library card carries on `page`, or null. Mirrors the
 * web's cards (components/library/library-card.tsx, game-library-card.tsx,
 * watchlist-show-controls.tsx and missing-show-card.tsx): movies unplan on
 * Watchlist and unmark on Watched; a game is removed with the bookmark until
 * it is started and with the X after; a show TMDB no longer has offers Stop
 * tracking; every other show card has no button (AGENTS.md section 7: its
 * history is edited on the show screen).
 *
 * Unlike the web (owner's choice, 2026-11-30): an Up next card has no Mark
 * next watched, since its pill names the episode and the show screen marks
 * it; a Coming soon card (a movie's `upcoming`, a game's `coming-soon`) has
 * no bookmark, since its date pill says why it is there and its long press
 * menu still removes it; and every button sits bottom right.
 */
export function cardActionFor(
  entry: V1LibraryEntry,
  page: LibraryPageKey,
): CardAction | null {
  switch (entry.type) {
    case "movie":
      return movieCardAction(
        page,
        cardName(entry, LIBRARY_CARD_ACTION_LABELS.missingTitle),
      );
    case "game":
      if (entry.card?.kind === "title") {
        return gameCardAction(page, entry.card.name, isStartedGame(entry.user));
      }
      return {
        kind: "remove_game",
        look: "remove",
        label: LIBRARY_CARD_ACTION_LABELS.removeGame(
          cardName(entry, LIBRARY_CARD_ACTION_LABELS.missingGame),
        ),
      };
    case "tv":
      if (entry.card?.kind === "missing") {
        return {
          kind: "stop_tracking",
          look: "planned",
          label: MISSING_SHOW_COPY.stopLabel,
        };
      }
      return null;
  }
}

/**
 * A movie card's quick action on `page`: the rule `cardActionFor` applies to
 * a library card, which the catalog cards share, so a movie carries the same
 * button on Home as on its library page (prompts/mobile-card-parity.md,
 * follow-up; AGENTS.md section 7). Coming soon has none.
 */
export function movieCardAction(
  page: LibraryPageKey,
  name: string,
): CardAction | null {
  if (page === "upcoming") return null;
  if (page === "watched") {
    return {
      kind: "unmark_movie",
      look: "watched",
      label: LIBRARY_CARD_ACTION_LABELS.unmarkMovie(name),
    };
  }
  return {
    kind: "unplan_movie",
    look: "planned",
    label: LIBRARY_CARD_ACTION_LABELS.removeFromPage(name, page, "movie"),
  };
}

/**
 * A game card's quick action on `page`, shared by the library and catalog
 * cards like `movieCardAction`: the X once the game is Playing or Finished,
 * else the bookmark, and none on Coming soon (AGENTS.md section 7).
 *
 * @param started Whether the game is Playing or Finished.
 */
export function gameCardAction(
  page: LibraryPageKey,
  name: string,
  started: boolean,
): CardAction | null {
  if (started) {
    return {
      kind: "remove_game",
      look: "remove",
      label: LIBRARY_CARD_ACTION_LABELS.removeGame(name),
    };
  }
  if (page === "coming-soon") return null;
  return {
    kind: "remove_game",
    look: "planned",
    label: LIBRARY_CARD_ACTION_LABELS.removeFromPage(name, page, "game"),
  };
}

type LibraryData = InfiniteData<V1Library>;

type CardWrite = { entry: V1LibraryEntry; action: CardAction };

/** The removal answers the Undo is built from, per write. */
type RemovalResult =
  | ({ kind: "movie" } & Awaited<ReturnType<typeof putMovieWatched>>)
  | ({ kind: "game" } & Awaited<ReturnType<typeof removeGame>>)
  | ({ kind: "show" } & Awaited<ReturnType<typeof untrackShow>>);

/** The library page without one entry: the card hides at once (decision 4). */
function withoutEntry(data: LibraryData, entry: V1LibraryEntry): LibraryData {
  return {
    ...data,
    pages: data.pages.map((loaded) => ({
      ...loaded,
      entries: loaded.entries.filter(
        (shown) => !(shown.type === entry.type && shown.id === entry.id),
      ),
    })),
  };
}

/** One toast per card, so several removals in a row each keep their Undo. */
function controlFor(type: LibraryType, page: LibraryPageKey, id: number) {
  return `library-${type}-${page}-${id}`;
}

/** Each write also changes the title's own state on its screen (decision 6). */
const TITLE_STATE_KEYS = [
  [PRIVATE_QUERY_ROOT, "titles"],
  [PRIVATE_QUERY_ROOT, "season"],
];

/** Keeps the page as it is: an Undo waits for the server's order. */
function unchanged(data: LibraryData): LibraryData {
  return data;
}

/**
 * The quick actions of one library page (prompts/mobile-card-quick-actions.md at v0.0.105,
 * decisions 4 to 6). Every write goes through `useTrackingWrite` with the
 * page's own cached query as its state, so a removal hides the card at once,
 * a refusal brings it back with the server's reason (and Retry offline), and
 * the page is refetched afterwards: placement stays the server's (AGENTS.md
 * section 9, section 11). Each Undo posts the write's own answer through
 * `postRestore`, never a copy of the page's state.
 *
 * @returns `run` to start a card's action, and `isPending` to disable a card
 * whose write is in flight, so a double tap sends one write.
 */
export function useLibraryCardActions(
  type: LibraryType,
  path: LibraryPath,
  page: LibraryPageKey,
) {
  const toast = useToast();
  const offerUndo = useUndoToast();
  const stateKey = libraryKeys.page(type, path);
  const control = (vars: CardWrite) => controlFor(type, page, vars.entry.id);

  const pending = useMutationState({
    filters: { mutationKey: stateKey, status: "pending" },
    select: (mutation) => mutation.state.variables as CardWrite | undefined,
  });

  /** Runs an Undo and closes its toast once it settles, whatever the answer. */
  function settle(promise: Promise<unknown>, done: () => void) {
    promise.catch(() => {}).finally(done);
  }

  const movieUndo = useTrackingWrite({
    stateKey,
    control: (
      cleared: ClearedOf<"movie_watchlist"> | ClearedOf<"movie_watched">,
    ) => `${controlFor(type, page, cleared.movieId)}-undo`,
    apply: unchanged,
    write: restoreMovie,
    alsoInvalidate: TITLE_STATE_KEYS,
    failure: TRACKING_MESSAGES.write_failed,
    expired: page === "coming-soon" ? undefined : UNDO_EXPIRED_MESSAGES[page],
  });

  const gameUndo = useTrackingWrite({
    stateKey,
    control: (cleared: ClearedOf<"game_removed">) =>
      `${controlFor(type, page, cleared.gameId)}-undo`,
    apply: unchanged,
    write: restoreGame,
    alsoInvalidate: TITLE_STATE_KEYS,
    failure: GAME_TRACKING_MESSAGES.write_failed,
    expired: GAME_UNDO_MESSAGES.undoExpired,
  });

  const showUndo = useTrackingWrite({
    stateKey,
    control: (cleared: ClearedOf<"show_tracking">) =>
      `${controlFor(type, page, cleared.showId)}-undo`,
    apply: unchanged,
    write: restoreShowTracking,
    alsoInvalidate: TITLE_STATE_KEYS,
    failure: SHOW_TRACKING_MESSAGES.write_failed,
    expired: SHOW_TRACKING_COPY.undoExpired,
  });

  const removal = useTrackingWrite({
    stateKey,
    control,
    apply: (data: LibraryData, vars: CardWrite) =>
      withoutEntry(data, vars.entry),
    write: async ({ entry, action }: CardWrite): Promise<RemovalResult> => {
      switch (action.kind) {
        case "unmark_movie":
          return { kind: "movie", ...(await putMovieWatched(entry.id, false)) };
        case "unplan_movie":
          return {
            kind: "movie",
            ...(await putMovieWatchlist(entry.id, false)),
          };
        case "remove_game":
          return { kind: "game", ...(await removeGame(entry.id)) };
        default:
          return { kind: "show", ...(await untrackShow(entry.id)) };
      }
    },
    alsoInvalidate: TITLE_STATE_KEYS,
    failure:
      type === "game"
        ? GAME_TRACKING_MESSAGES.write_failed
        : type === "tv"
          ? SHOW_TRACKING_MESSAGES.write_failed
          : TRACKING_MESSAGES.write_failed,
    onSuccess: (result, vars) => {
      const id = control(vars);
      const entryId = vars.entry.id;
      if (result.kind === "movie") {
        if (page === "coming-soon") return;
        const message = LIBRARY_MESSAGES[page].removed;
        if (vars.action.kind === "unplan_movie") {
          offerUndo(message, id, (done) =>
            settle(
              movieUndo.mutateAsync({
                kind: "movie_watchlist",
                movieId: entryId,
              }),
              done,
            ),
          );
          return;
        }
        // An unmark that removed nothing (another device got there first)
        // has nothing to put back (prompts/movie-plan-watched-exclusive.md at v0.0.105).
        const cleared = result.cleared;
        if (!cleared) {
          toast.show({ id, message });
          return;
        }
        offerUndo(
          cleared.rating === null
            ? message
            : `${message}. ${LIBRARY_MESSAGES.watched.scoreRemoved}`,
          id,
          (done) =>
            settle(
              movieUndo.mutateAsync({
                kind: "movie_watched",
                movieId: entryId,
                ...cleared,
              }),
              done,
            ),
        );
        return;
      }
      if (result.kind === "game") {
        const undo = result.undo;
        if (undo?.kind !== "removed") {
          toast.show({ id, message: GAME_UNDO_MESSAGES.removed });
          return;
        }
        const cleared: ClearedOf<"game_removed"> = {
          kind: "game_removed",
          gameId: entryId,
          previous: undo.previous,
          removedAt: undo.removedAt,
        };
        offerUndo(GAME_UNDO_MESSAGES.removed, id, (done) =>
          settle(gameUndo.mutateAsync(cleared), done),
        );
        return;
      }
      const message = SHOW_TRACKING_COPY.stopped(MISSING_SHOW_COPY.toastName);
      const undo = result.undo;
      if (undo === null) {
        toast.show({ id, message });
        return;
      }
      offerUndo(message, id, (done) =>
        settle(
          showUndo.mutateAsync({
            kind: "show_tracking",
            showId: entryId,
            undo,
          }),
          done,
        ),
      );
    },
  });

  return {
    run: (entry: V1LibraryEntry, action: CardAction) =>
      removal.mutate({ entry, action }),
    isPending: (entry: V1LibraryEntry) =>
      pending.some(
        (vars) =>
          vars?.entry !== undefined &&
          vars.entry.type === entry.type &&
          vars.entry.id === entry.id,
      ),
  };
}
