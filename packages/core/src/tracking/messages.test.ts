import { describe, expect, it } from "vitest";

import {
  CATALOG_CARD_ACTION_LABELS,
  EPISODE_MARK_MESSAGES,
  EPISODE_TRACKING_MESSAGES,
  episodeCode,
  GAME_DATE_LINES,
  GAME_STATUS_LABELS,
  GAME_TRACKING_MESSAGES,
  GAME_UNDO_MESSAGES,
  LIBRARY_CARD_ACTION_LABELS,
  LIBRARY_CARD_MESSAGES,
  LIBRARY_COPY,
  LIBRARY_NOTES,
  LIBRARY_SIGNED_OUT,
  libraryCopy,
  MARK_NEXT_MESSAGES,
  MOVIE_TRACKING_LABELS,
  NEXT_EPISODE_MESSAGES,
  SEASON_MESSAGES,
  SEASON_PAGE_COPY,
  SHOW_PROGRESS_MESSAGES,
  SHOW_TRACKING_COPY,
  SHOW_TRACKING_MESSAGES,
  seasonCode,
  TRACKING_MESSAGES,
  UPCOMING_MESSAGES,
  WATCHED_SHOW_LABELS,
} from "./messages";

/**
 * covers: spec 0011, AC-7, AC-10, AC-11, AC-14
 *
 * The copy the season toasts and episode controls show. The strings are the
 * contract the verify steps read, so the exact wording is pinned.
 */
describe("SEASON_MESSAGES", () => {
  it("counts in the singular for one episode (AC-10, AC-11)", () => {
    expect(SEASON_MESSAGES.marked(1)).toBe("Marked 1 episode watched");
    expect(SEASON_MESSAGES.unmarked(1)).toBe("Unmarked 1 episode");
  });

  it("counts in the plural otherwise (AC-10, AC-11)", () => {
    expect(SEASON_MESSAGES.marked(7)).toBe("Marked 7 episodes watched");
    expect(SEASON_MESSAGES.unmarked(20)).toBe("Unmarked 20 episodes");
  });

  it("says nothing changed when every aired episode is already watched (AC-10)", () => {
    expect(SEASON_MESSAGES.nothingToMark).toBe(
      "Every aired episode is already watched",
    );
  });
});

describe("EPISODE_TRACKING_MESSAGES", () => {
  it("names the episode, not a movie, when it cannot be tracked (AC-7)", () => {
    expect(EPISODE_TRACKING_MESSAGES.not_found).toBe(
      "This episode isn't available to track.",
    );
    expect(EPISODE_TRACKING_MESSAGES.not_aired).toBe(
      "This episode hasn't aired yet.",
    );
  });

  it("points a refused Undo back at this page, not the movie page", () => {
    expect(EPISODE_TRACKING_MESSAGES.undo_expired).not.toMatch(/movie/i);
  });

  it("keeps the shared session copy, so the Sign in toast reads the same (AC-14)", () => {
    expect(EPISODE_TRACKING_MESSAGES.session_expired).toBe(
      TRACKING_MESSAGES.session_expired,
    );
  });

  it("has a non empty line for every error, and none mentions a movie", () => {
    for (const line of Object.values(EPISODE_TRACKING_MESSAGES)) {
      expect(line.length).toBeGreaterThan(0);
      expect(line).not.toMatch(/movie/i);
    }
  });
});

/** covers: spec 0013, AC-1, AC-4, AC-8, AC-10, AC-11, AC-15 */
describe("SHOW_TRACKING_COPY (spec 0020, AC-2 to AC-5)", () => {
  it("labels the toggle Plan to watch or Tracking, named for Stop tracking", () => {
    expect(SHOW_TRACKING_COPY.tracking).toBe("Tracking");
    expect(SHOW_TRACKING_COPY.stopLabel("Severance")).toBe(
      "Stop tracking Severance",
    );
  });

  it("offers Plan to watch and names the show in each toast", () => {
    expect(SHOW_TRACKING_COPY.plan).toBe("Plan to watch");
    expect(SHOW_TRACKING_COPY.added("Severance")).toBe(
      "Severance added to your shows",
    );
    expect(SHOW_TRACKING_COPY.stopped("Severance")).toBe(
      "Stopped tracking Severance",
    );
    expect(SHOW_TRACKING_COPY.undoExpired).toBe(
      "Couldn't undo. Track the show again from its page.",
    );
  });

  it("names a show, not a movie, on every failure line", () => {
    expect(SHOW_TRACKING_MESSAGES.not_found).toBe(
      "This show isn't available to track.",
    );
    for (const line of Object.values(SHOW_TRACKING_MESSAGES)) {
      expect(line).not.toMatch(/movie/i);
    }
  });

  it("keeps the shared session copy, so the Sign in toast reads the same", () => {
    expect(SHOW_TRACKING_MESSAGES.session_expired).toBe(
      TRACKING_MESSAGES.session_expired,
    );
  });
});

describe("SHOW_PROGRESS_MESSAGES (spec 0013, AC-10, AC-11)", () => {
  it("counts in the singular for one aired episode", () => {
    expect(SHOW_PROGRESS_MESSAGES.counted(0, 1)).toBe("0 of 1 episode watched");
  });

  it("counts in the plural otherwise, keyed on the total", () => {
    expect(SHOW_PROGRESS_MESSAGES.counted(1, 62)).toBe(
      "1 of 62 episodes watched",
    );
  });

  it("has the none aired and unavailable lines, with no number in either", () => {
    expect(SHOW_PROGRESS_MESSAGES.noneAired).toBe("No episodes have aired yet");
    expect(SHOW_PROGRESS_MESSAGES.unavailable).toBe(
      "Progress unavailable right now",
    );
    expect(SHOW_PROGRESS_MESSAGES.noneAired).not.toMatch(/\d|%/);
  });
});

describe("NEXT_EPISODE_MESSAGES and MARK_NEXT_MESSAGES (spec 0020, AC-9)", () => {
  it("shows the short code on the pill and spells it out for screen readers", () => {
    expect(NEXT_EPISODE_MESSAGES.pill(2, 5)).toBe("S02E05");
    expect(episodeCode(12, 10)).toBe("S12E10");
    expect(episodeCode(1, 100)).toBe("S01E100");
    expect(seasonCode(3)).toBe("S03");
    expect(seasonCode(12)).toBe("S12");
    expect(seasonCode(0)).toBe("SP");
    expect(NEXT_EPISODE_MESSAGES.accessible(2, 5)).toBe(
      "Next episode, season 2 episode 5",
    );
  });

  it("names the show and episode on the button and both toasts", () => {
    expect(MARK_NEXT_MESSAGES.markLabel("Severance", 1, 3)).toBe(
      "Mark Severance season 1 episode 3 watched",
    );
    expect(MARK_NEXT_MESSAGES.marked("Severance", 1, 3)).toBe(
      "Marked Severance S01E03 watched",
    );
    expect(MARK_NEXT_MESSAGES.alreadyWatched("Severance", 1, 3)).toBe(
      "Severance S01E03 was already watched",
    );
  });
});

describe("UPCOMING_MESSAGES (spec 0020, AC-11, AC-13)", () => {
  it("puts the short date on the pill and the full date in the spoken text", () => {
    expect(UPCOMING_MESSAGES.datedPill(2, 1, "20.10.2026")).toBe(
      "S02E01 · 20.10.2026",
    );
    expect(UPCOMING_MESSAGES.episodeAirs(2, 1, "October 20, 2026")).toBe(
      "Season 2 episode 1 airs October 20, 2026",
    );
    expect(UPCOMING_MESSAGES.releases("October 20, 2026")).toBe(
      "Releases October 20, 2026",
    );
  });

  it("says Date TBA with no date", () => {
    expect(UPCOMING_MESSAGES.dateTba).toBe("Date TBA");
  });
});

describe("LIBRARY_COPY (spec 0020, AC-18)", () => {
  it("pins every empty state", () => {
    expect(LIBRARY_COPY.watchlist.tv.empty).toEqual({
      title: "Nothing to watch right now",
      description:
        "Plan a show or catch up on one and its next episode shows up here.",
    });
    expect(LIBRARY_COPY.upcoming.tv.empty).toEqual({
      title: "Nothing coming up",
      description:
        "Planned shows not out yet, and shows you're caught up on with a dated next episode, show up here.",
    });
    expect(LIBRARY_COPY.watched.tv.empty).toEqual({
      title: "No watched shows yet",
      description: "Shows you're caught up on show up here.",
    });
    expect(LIBRARY_COPY.watchlist.movie.empty).toEqual({
      title: "No movies to watch",
      description: "Planned movies that are already out show up here.",
    });
    expect(LIBRARY_COPY.upcoming.movie.empty).toEqual({
      title: "Nothing coming soon",
      description: "Planned movies not released yet show up here.",
    });
    expect(LIBRARY_COPY.watched.movie.empty).toEqual({
      title: "No watched movies yet",
      description: "Movies you mark watched show up here.",
    });
  });

  it("offers the catalog the tab lists", () => {
    expect(LIBRARY_COPY.upcoming.tv.browse).toBe("Browse shows");
    expect(LIBRARY_COPY.upcoming.movie.browse).toBe("Browse movies");
  });
});

describe("LIBRARY_NOTES, labels and the held section (spec 0020, AC-10, AC-12, AC-16, AC-17)", () => {
  it("states the ceiling per media type", () => {
    expect(LIBRARY_NOTES.checked(500, "tv")).toBe(
      "Checked your 500 most recent shows",
    );
    expect(LIBRARY_NOTES.checked(500, "movie")).toBe(
      "Checked your 500 most recent movies",
    );
    expect(LIBRARY_NOTES.checked(500, "game")).toBe(
      "Checked your 500 most recent games",
    );
  });

  it("counts the failed titles in the singular and plural", () => {
    expect(LIBRARY_NOTES.failed(1, "tv")).toBe("1 show couldn't be loaded");
    expect(LIBRARY_NOTES.failed(3, "movie")).toBe(
      "3 movies couldn't be loaded",
    );
  });

  it("names a missing or failed library card and the personal badges", () => {
    expect(LIBRARY_CARD_MESSAGES.missing("TMDB")).toBe("No longer on TMDB");
    expect(LIBRARY_CARD_MESSAGES.missing("IGDB")).toBe("No longer on IGDB");
    expect(LIBRARY_CARD_MESSAGES.failed).toBe("Couldn't load this title");
    expect(LIBRARY_CARD_MESSAGES.yourScore).toBe("Your score");
    expect(LIBRARY_CARD_MESSAGES.yourShowRating).toBe("Your show rating");
    expect(LIBRARY_SIGNED_OUT.title).toBe("Sign in to see your library");
  });

  it("names a library card's quick action as both apps' cards do", () => {
    const labels = LIBRARY_CARD_ACTION_LABELS;
    expect(labels.unmarkMovie("Dune")).toBe("Unmark Dune as watched");
    expect(labels.removeFromPage("Dune", "watchlist", "movie")).toBe(
      "Remove Dune from Watchlist",
    );
    expect(labels.removeFromPage("Hades", "watchlist", "game")).toBe(
      "Remove Hades from Want to play",
    );
    expect(labels.removeGame(labels.missingGame)).toBe(
      "Remove missing game from your games",
    );
    expect(labels.unmarkMovie(labels.missingTitle)).toBe(
      "Unmark missing title as watched",
    );
  });

  it("names a catalog card's actions as the web's card buttons did", () => {
    const labels = CATALOG_CARD_ACTION_LABELS;
    expect(labels.plan("Dune")).toBe("Plan Dune");
    expect(labels.unmarkMovie("Dune")).toBe("Unmark Dune as watched");
    expect(labels.track("Severance")).toBe("Track Severance");
    expect(labels.stopTracking("Severance")).toBe("Stop tracking Severance");
    expect(labels.wantToPlay("Hades")).toBe("Want to play: Hades");
    expect(labels.menu).toEqual({
      plan: "Plan",
      unplan: "Remove from plan",
      markWatched: "Mark watched",
      unmark: "Remove watched mark",
      track: "Track",
      stopTracking: "Stop tracking",
      wantToPlay: "Want to play",
      removeGame: "Remove from your games",
    });
  });

  it("labels a Watched show Finished or Caught up", () => {
    expect(WATCHED_SHOW_LABELS).toEqual({
      finished: "Finished",
      caught_up: "Caught up",
    });
  });
});

describe("game copy (spec 0026, AC-2, AC-4, AC-5)", () => {
  it("labels the three pills in their order", () => {
    expect(Object.values(GAME_STATUS_LABELS)).toEqual([
      "Want to play",
      "Playing",
      "Finished",
    ]);
  });

  it("pins the two Undo toasts and the refused Undo line", () => {
    expect(GAME_UNDO_MESSAGES).toEqual({
      removed: "Removed from your games.",
      scoreCleared: "Moved to Want to play. Your score was removed.",
      undoExpired: "Couldn't undo. Set the status again on this page.",
    });
    expect(GAME_TRACKING_MESSAGES.undo_expired).toBe(
      GAME_UNDO_MESSAGES.undoExpired,
    );
  });

  it("names IGDB, never TMDB or a movie, on every failure line", () => {
    for (const line of Object.values(GAME_TRACKING_MESSAGES)) {
      expect(line.length).toBeGreaterThan(0);
      expect(line).not.toMatch(/TMDB|movie/i);
    }
    expect(GAME_TRACKING_MESSAGES.igdb_unavailable).toMatch(/IGDB/);
  });

  it("keeps the shared session copy, so the Sign in toast reads the same (AC-10)", () => {
    expect(GAME_TRACKING_MESSAGES.session_expired).toBe(
      TRACKING_MESSAGES.session_expired,
    );
  });
});

/** covers: spec 0027, AC-9, AC-14 */
describe("the games tabs' copy (spec 0027)", () => {
  it("pins each empty games tab's text and its Browse games button (AC-14; spec 0028, AC-17)", () => {
    expect(LIBRARY_COPY.watchlist.game).toEqual({
      grid: "Games you want to play",
      empty: {
        title: "No games to play yet",
        description: "Released games you mark Want to play show up here.",
      },
      browse: "Browse games",
    });
    expect(LIBRARY_COPY.upcoming.game).toEqual({
      grid: "Games you're playing",
      empty: {
        title: "Nothing in progress",
        description: "Games you mark Playing show up here.",
      },
      browse: "Browse games",
    });
    expect(LIBRARY_COPY.watched.game).toEqual({
      grid: "Games you finished",
      empty: {
        title: "No finished games yet",
        description: "Games you mark Finished show up here.",
      },
      browse: "Browse games",
    });
  });

  // covers: prompts/game-coming-soon.md at v0.0.105
  it("pins the games Coming soon copy", () => {
    expect(libraryCopy("coming-soon", "game")).toEqual({
      grid: "Unreleased games you want to play",
      empty: {
        title: "No unreleased games on your list",
        description: "Want to play games that aren't out yet show up here.",
      },
      browse: "Browse games",
    });
    expect(libraryCopy("upcoming", "game")).toBe(LIBRARY_COPY.upcoming.game);
  });

  it("keeps a browse button on every show and movie tab", () => {
    for (const list of ["watchlist", "upcoming", "watched"] as const) {
      expect(LIBRARY_COPY[list].tv.browse).toBe("Browse shows");
      expect(LIBRARY_COPY[list].movie.browse).toBe("Browse movies");
    }
  });

  it("writes the Started and Finished month lines (AC-9)", () => {
    expect(GAME_DATE_LINES.started("Feb 2026")).toBe("Started Feb 2026");
    expect(GAME_DATE_LINES.finished("Oct 2026")).toBe("Finished Oct 2026");
  });
});

describe("SEASON_PAGE_COPY", () => {
  it("names an unnamed episode by its number, never an invented title", () => {
    expect(SEASON_PAGE_COPY.episodeName(null, 4)).toBe("Episode 4");
    expect(SEASON_PAGE_COPY.episodeName("Pilot", 1)).toBe("Pilot");
  });

  it("counts watched aired episodes and dates an upcoming one", () => {
    expect(SEASON_PAGE_COPY.watchedCount(3, 10)).toBe("3 of 10 watched");
    expect(SEASON_PAGE_COPY.airs("Mar 3, 2027")).toBe("Airs Mar 3, 2027");
  });
});

describe("MOVIE_TRACKING_LABELS and EPISODE_MARK_MESSAGES", () => {
  it("pins the pill words and the episode mark toast", () => {
    expect(MOVIE_TRACKING_LABELS.planned).toBe("Planned");
    expect(EPISODE_MARK_MESSAGES.marked("Pilot")).toBe("Marked Pilot watched");
  });
});
