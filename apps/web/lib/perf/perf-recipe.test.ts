import { describe, expect, it } from "vitest";

import {
  FULLY_MARKED_SHOWS,
  GAMES,
  PLANNED_MOVIES,
  TRACKED_SHOWS,
  WATCHED_MOVIES,
} from "../../../../scripts/perf/recipe";
import { EPISODE_WRITE, READS, SAMPLES } from "../../../../scripts/perf/routes";

/**
 * covers: spec 0037, AC-9. The measure account's library is fixed data that
 * `pnpm perf:seed` writes and `pnpm perf:api` reads, so the two files must
 * agree, and the recipe must obey the product rules the API enforces, or the
 * seed fails halfway on a real account.
 */
const duplicates = (values: number[]) =>
  values.filter((value, index) => values.indexOf(value) !== index);

describe("the measure account recipe", () => {
  it("lists every ID once", () => {
    expect(duplicates(TRACKED_SHOWS)).toEqual([]);
    expect(duplicates(PLANNED_MOVIES)).toEqual([]);
    expect(duplicates(WATCHED_MOVIES)).toEqual([]);
    expect(duplicates(GAMES.map(([id]) => id))).toEqual([]);
  });

  // AGENTS.md section 7: a movie is planned or watched, never both.
  it("never plans and watches the same movie", () => {
    const watched = new Set(WATCHED_MOVIES);
    expect(PLANNED_MOVIES.filter((id) => watched.has(id))).toEqual([]);
  });

  it("reaches the heavy user size the spec names", () => {
    expect(TRACKED_SHOWS.length).toBeGreaterThanOrEqual(50);
    expect(
      PLANNED_MOVIES.length + WATCHED_MOVIES.length,
    ).toBeGreaterThanOrEqual(100);
    expect(GAMES.length).toBeGreaterThanOrEqual(25);
  });

  it("tracks every fully marked show", () => {
    for (const id of FULLY_MARKED_SHOWS) expect(TRACKED_SHOWS).toContain(id);
  });

  it("gives every game one of the three statuses", () => {
    for (const [id, status] of GAMES) {
      expect(["want_to_play", "playing", "finished"], String(id)).toContain(
        status,
      );
    }
  });
});

describe("the recipe and the route map", () => {
  // AC-7: the episode write needs an unmarked episode on a tracked show.
  it("tracks the long show and leaves it unmarked", () => {
    expect(TRACKED_SHOWS).toContain(SAMPLES.longShow);
    expect(FULLY_MARKED_SHOWS).not.toContain(SAMPLES.longShow);
    expect(EPISODE_WRITE.showId).toBe(SAMPLES.longShow);
  });

  it("tracks both sample shows the show page reads", () => {
    expect(TRACKED_SHOWS).toContain(SAMPLES.show);
  });

  it("holds the sample movie and game in the library", () => {
    expect([...PLANNED_MOVIES, ...WATCHED_MOVIES]).toContain(SAMPLES.movie);
    expect(GAMES.map(([id]) => id)).toContain(SAMPLES.game);
  });

  it("asks Home only about tracked shows", () => {
    const home = READS.find((entry) => entry.name === "me.titles.home");
    const ids = new URL(home?.path ?? "", "http://x").searchParams
      .get("ids")
      ?.split(",")
      .map((key) => Number(key.replace("tv:", "")));
    expect(ids?.length).toBeGreaterThan(0);
    for (const id of ids ?? []) expect(TRACKED_SHOWS).toContain(id);
  });
});
