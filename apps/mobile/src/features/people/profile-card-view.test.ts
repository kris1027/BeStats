import type { V1ProfileLibraryEntry } from "@bestats/core/api/v1/people";
import type { LibraryPageKey } from "@bestats/core/catalog/library-list";

import { profileCardView } from "./profile-card-view";

/** covers: spec 0044, AC-7 and AC-8, the Card faces table. */
type Movie = Extract<V1ProfileLibraryEntry, { type: "movie" }>;
type Show = Extract<V1ProfileLibraryEntry, { type: "tv" }>;
type Game = Extract<V1ProfileLibraryEntry, { type: "game" }>;

const movie = (rating: number | null = 8): Movie => ({
  type: "movie",
  id: 603,
  path: "/movies/603",
  rating,
  card: {
    kind: "title",
    name: "The Matrix",
    posterUrl: "https://image.test/m.jpg",
    releaseDate: "2027-03-31",
  },
});
const show = (
  place: Extract<NonNullable<Show["card"]>, { kind: "title" }>["place"],
  rating: number | null = 7,
): Show => ({
  type: "tv",
  id: 1399,
  path: "/shows/1399",
  rating,
  card: { kind: "title", name: "Game of Thrones", posterUrl: null, place },
});
const game = (rating: number | null = 9): Game => ({
  type: "game",
  id: 7,
  path: "/games/7",
  rating,
  card: {
    kind: "title",
    name: "Hades",
    coverUrl: "https://image.test/g.jpg",
    releaseDate: "2027-05-01",
  },
});
const face = (
  entry: V1ProfileLibraryEntry,
  page: LibraryPageKey,
  own = false,
) => profileCardView(entry, page, own).face;

it.each<[string, V1ProfileLibraryEntry, LibraryPageKey, boolean]>([
  ["Watchlist movie", movie(), "watchlist", false],
  ["Coming soon movie", movie(), "upcoming", true],
  ["Watched movie", movie(), "watched", false],
  ["Coming soon game", game(), "coming-soon", true],
  ["Want to play game", game(), "watchlist", false],
  ["Playing game", game(), "upcoming", false],
  ["Finished game", game(), "watched", false],
])(
  "%s: their score, and a pill only for a release date",
  (_, entry, page, dated) => {
    const drawn = face(entry, page);
    expect(drawn.badge?.tone).toBe("personal");
    expect(drawn.badge?.label).toMatch(/^Their score [89]$/);
    expect(drawn.pill?.isDate ?? false).toBe(dated);
    expect(face({ ...entry, rating: null }, page).badge).toBeNull();
  },
);

it("draws a show's calculated rating and its page's pill", () => {
  const next = { season: 2, episode: 5 };
  const upNext = face(show({ page: "watchlist", next }), "watchlist");
  expect(upNext.pill).toMatchObject({ text: "S02E05", nextEpisode: true });
  expect(upNext.badge).toMatchObject({
    text: "7.0",
    label: "Their show rating 7.0",
  });

  const upcoming = profileCardView(
    show({ page: "upcoming", next, airDate: "2027-01-02" }),
    "upcoming",
    false,
  );
  expect(upcoming.face.pill?.isDate).toBe(true);
  expect(upcoming.episodeLine).toBe("S02E05");

  const watched = profileCardView(
    show({ page: "watched", label: "finished" }, null),
    "watched",
    false,
  );
  expect(watched.face).toEqual({ badge: null, pill: null });
  expect(JSON.stringify(watched)).not.toContain("Finished");
});

it("says Your on your own profile", () => {
  expect(face(movie(), "watched", true).badge?.label).toBe("Your score 8");
  expect(
    face(show({ page: "watched", label: "finished" }), "watched", true).badge
      ?.label,
  ).toBe("Your show rating 7.0");
});

it("keeps the score on a failed card and drops it on a missing one", () => {
  const failed = profileCardView({ ...movie(), card: null }, "watched", false);
  expect(failed).toMatchObject({
    kind: "failed",
    name: "Couldn't load this title",
  });
  expect(failed.face.badge?.text).toBe("8");
  const missing = profileCardView(
    { ...movie(), card: { kind: "missing" } },
    "watched",
    false,
  );
  expect(missing).toMatchObject({
    kind: "missing",
    name: "Title unavailable",
    face: { badge: null, pill: null },
  });
});
