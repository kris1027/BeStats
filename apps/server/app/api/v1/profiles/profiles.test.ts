import {
  v1PersonProfileSchema,
  v1ProfileLibrarySchema,
} from "@bestats/core/api/v1/people";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AUTH,
  calls,
  ctx,
  errorOf,
  fakeClient,
  req,
  resetDb,
  setDbResult,
  VERSION,
} from "../test-kit";

/**
 * covers: spec 0044, AC-2, AC-7 to AC-10, AC-12, AC-14, AC-17, AC-18, AC-20.
 * Supabase and the catalogs are the boundaries: who may see what is proven in
 * `supabase/tests/210` to `270`, and parity with the owner's own Library against
 * the real database in `app/api/v1/profiles.local.ts`. Placement is real here.
 */
const verifyBearer = vi.fn();
vi.mock("@/lib/supabase/bearer", () => ({ verifyBearer }));

class FakeTmdbError extends Error {}
class FakeIgdbError extends Error {}
const getMovieSummaries = vi.fn();
const getMoviesSettled = vi.fn();
const getTvShowsSettled = vi.fn();
const getGamesByIds = vi.fn();
vi.mock("@/lib/tmdb", () => ({
  getMovieSummaries,
  getMoviesSettled,
  getTvShowsSettled,
  TmdbError: FakeTmdbError,
}));
vi.mock("@/lib/igdb", () => ({ getGamesByIds, IgdbError: FakeIgdbError }));

const { GET: getProfile } = await import("./[profile]/route");
const { GET: getLibrary } = await import("./[profile]/library/route");

const OWNER = "33333333-3333-4333-8333-333333333333";
const ROW = {
  user_id: OWNER,
  username: "Anna",
  access: "full",
  visibility: "public",
  follower_count: 1,
  following_count: 12,
  my_follow: "none",
  their_follow: "none",
  movies_watched: 2,
  episodes_watched: 1234,
  shows_tracked: 8,
  games_finished: 0,
};
const NO_COUNTS = {
  movies_watched: null,
  episodes_watched: null,
  shows_tracked: null,
  games_finished: null,
};

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  resetDb();
  verifyBearer.mockResolvedValue({ userId: "user-a", client: fakeClient() });
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

const profile = (name: string, headers: Record<string, string> = AUTH) =>
  getProfile(
    req(`/api/v1/profiles/${encodeURIComponent(name)}`, headers),
    ctx({ profile: name }),
  );
const library = (
  query: string,
  id = OWNER,
  headers: Record<string, string> = AUTH,
) =>
  getLibrary(
    req(`/api/v1/profiles/${id}/library?${query}`, headers),
    ctx({ profile: id }),
  );
const rows = (data: unknown[], count = data.length) =>
  setDbResult({ data, error: null, count });
const logged = () => warn.mock.calls.flat().join(" ");

/** Every key and string in a body that reads like a time from history. */
function times(value: unknown, path = ""): string[] {
  if (typeof value === "string") {
    return /\d{4}-\d{2}-\d{2}T/.test(value) ? [path] : [];
  }
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, inner]) => [
    ...(/(At|_at|Position|_position)$/.test(key) ? [`${path}.${key}`] : []),
    ...times(inner, `${path}.${key}`),
  ]);
}

describe("GET /api/v1/profiles/{username}", () => {
  it("answers a full view with its six counts, private and uncached", async () => {
    setDbResult({ data: ROW, error: null });
    const response = await profile("anna");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const body = await response.json();
    expect(v1PersonProfileSchema.parse(body)).toEqual(body);
    expect(body).toMatchObject({
      access: "full",
      username: "Anna",
      episodesWatched: 1234,
    });
    expect(times(body)).toEqual([]);
    expect(calls.find((call) => call.method === "rpc")?.args).toEqual([
      "find_profile",
      { p_username: "anna" },
    ]);
  });

  it("leaves the tracking counts out of a private view, not null", async () => {
    setDbResult({
      data: {
        ...ROW,
        ...NO_COUNTS,
        access: "limited",
        visibility: "private",
        my_follow: "requested",
      },
      error: null,
    });
    const body = await (await profile("anna")).json();
    expect(body).toEqual({
      access: "limited",
      userId: OWNER,
      username: "Anna",
      visibility: "private",
      followerCount: 1,
      followingCount: 12,
      myFollow: "requested",
      theirFollow: "none",
    });
  });

  it("gives only the name of someone the caller blocked", async () => {
    setDbResult({
      data: {
        ...ROW,
        ...NO_COUNTS,
        access: "blocked_by_you",
        visibility: null,
        follower_count: null,
        following_count: null,
        my_follow: null,
        their_follow: null,
      },
      error: null,
    });
    expect(await (await profile("anna")).json()).toEqual({
      access: "blocked_by_you",
      userId: OWNER,
      username: "Anna",
    });
  });

  it("answers 404 when no profile comes back", async () => {
    setDbResult({ data: null, error: null });
    const response = await profile("nobody");
    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect((await errorOf(response)).code).toBe("not_found");
  });

  it.each(["a", "two words", "-anna", "ann%", "admin", "é".repeat(4)])(
    "answers %j, which nobody can be called, with 404 and no database call",
    async (name) => {
      expect((await profile(name)).status).toBe(404);
      expect(calls).toEqual([]);
    },
  );

  it("answers the hourly cap with 429", async () => {
    setDbResult({ data: null, error: { code: "BS009" } });
    const response = await profile("anna");
    expect(response.status).toBe(429);
    expect((await errorOf(response)).code).toBe("rate_limited");
  });

  it.each([
    ["the read fails", { data: null, error: { code: "XX000" } }],
    [
      "a full view misses a count",
      { data: { ...ROW, shows_tracked: null }, error: null },
    ],
    [
      "the access is not one to show",
      { data: { ...ROW, access: "none" }, error: null },
    ],
  ])("answers 500, never a guess, when %s", async (_, result) => {
    setDbResult(result);
    expect((await profile("anna")).status).toBe(500);
  });

  it("answers 401 without a verified token, reading nothing", async () => {
    verifyBearer.mockResolvedValue(null);
    expect((await profile("anna", VERSION)).status).toBe(401);
    expect(calls).toEqual([]);
  });

  it("logs the outcome, never the name, the account or the token", async () => {
    for (const code of ["BS009", "XX000"]) {
      setDbResult({ data: null, error: { code } });
      await profile("anna");
    }
    expect(logged()).toContain("profiles.get");
    expect(logged()).toContain("rate_limited");
    expect(logged()).not.toMatch(/anna|a\.b\.c|user-a/i);
  });
});

const MOVIE = {
  id: 603,
  title: "The Matrix",
  posterUrl: null,
  tmdbRating: 8.2,
  releaseDate: "1999-03-31",
};
const SHOW = {
  name: "Dark",
  posterUrl: null,
  tmdbRating: 8.4,
  status: "Ended",
  seasons: [
    { seasonNumber: 1, episodeCount: 3, airDate: "2017-12-01" },
    { seasonNumber: 2, episodeCount: 3, airDate: "2019-06-21" },
  ],
  lastEpisodeToAir: {
    seasonNumber: 2,
    episodeNumber: 3,
    airDate: "2019-06-21",
  },
  nextEpisodeToAir: null,
};
const GAME = {
  id: 1942,
  name: "The Witcher 3",
  coverUrl: null,
  communityRating: 93,
  releaseDate: "2015-05-19",
};
const season = (
  season_number: number,
  watched_count: number,
  furthest_episode: number | null,
  rating_sum = 0,
  rating_count = 0,
) => ({
  season_number,
  watched_count,
  furthest_episode,
  rating_sum,
  rating_count,
});
const showRow = (show_id: number, seasons: unknown[], position = 1) => ({
  show_id,
  activity_position: position,
  tracked_position: position,
  watched_position: position,
  seasons,
});

async function pageOf(response: Response) {
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  const body = await response.json();
  expect(times(body)).toEqual([]);
  expect(JSON.stringify(body)).not.toMatch(/tmdbRating|communityRating/);
  // Strict: nothing the contract does not name travels to the phone.
  expect(v1ProfileLibrarySchema.parse(body)).toEqual(body);
  return v1ProfileLibrarySchema.parse(body);
}

describe("GET /api/v1/profiles/{userId}/library", () => {
  it("places shows from the furthest episode and rates them by season", async () => {
    rows([
      // Season 2 watched to its last episode: done, whatever the gaps.
      showRow(1, [season(1, 1, 1, 17, 2), season(2, 1, 3, 6, 1)], 1),
      // Rated but never watched: still at its first episode.
      showRow(2, [season(1, 0, null, 10, 1)], 2),
      showRow(3, [], 3),
    ]);
    getTvShowsSettled.mockResolvedValue({
      found: new Map([1, 2, 3].map((id) => [id, { id, ...SHOW }])),
      missingIds: [],
      failedIds: [],
    });
    const watched = await pageOf(await library("type=tv&path=/watched"));
    // (8.5 + 6) / 2, each season weighing one.
    expect(watched.entries).toEqual([
      {
        type: "tv",
        id: 1,
        path: "/shows/1",
        rating: 7.25,
        card: {
          kind: "title",
          name: "Dark",
          posterUrl: null,
          place: { page: "watched", label: "finished" },
        },
      },
    ]);
    const next = await pageOf(await library("type=tv&path=/up-next"));
    expect(next.entries.map((entry) => [entry.id, entry.rating])).toEqual([
      [2, 10],
      [3, null],
    ]);
  });

  it("asks the database for that person, with the caller's client", async () => {
    rows([]);
    await pageOf(await library("type=movie&path=/watched&page=3"));
    expect(calls.map(({ method, args }) => [method, ...args])).toEqual([
      ["rpc", "profile_movies", { p_user_id: OWNER }, { count: "exact" }],
      ["eq", "state", "watched"],
      ["order", "list_position", { ascending: true }],
      ["range", 48, 71],
    ]);
  });

  it("keeps stored rows and their scores when the catalog is down", async () => {
    rows([{ movie_id: 603, rating: 9 }], 40);
    getMovieSummaries.mockRejectedValue(new FakeTmdbError());
    const movies = await pageOf(await library("type=movie&path=/watched"));
    expect(movies).toMatchObject({ total: 40, nextPage: 2 });
    expect(movies.entries[0]).toMatchObject({ rating: 9, card: null });

    rows([{ game_id: 1942, rating: 8 }]);
    getGamesByIds.mockRejectedValue(new FakeIgdbError());
    const games = await pageOf(await library("type=game&path=/playing"));
    expect(games.entries[0]).toMatchObject({ rating: 8, card: null });
  });

  it("answers 502 on a page only the catalog can place", async () => {
    getTvShowsSettled.mockRejectedValue(new FakeTmdbError());
    getMoviesSettled.mockRejectedValue(new FakeTmdbError());
    getGamesByIds.mockRejectedValue(new FakeIgdbError());
    rows([showRow(1, [])]);
    expect((await library("type=tv&path=/up-next")).status).toBe(502);
    rows([{ movie_id: 603, rating: null }]);
    expect((await library("type=movie&path=/watchlist")).status).toBe(502);
    rows([{ game_id: 1942, rating: null }]);
    expect((await library("type=game&path=/want-to-play")).status).toBe(502);
  });

  it("marks a title the catalog lost, and names the ones it answered", async () => {
    rows([
      { movie_id: 603, rating: null },
      { movie_id: 5, rating: 7 },
    ]);
    getMovieSummaries.mockResolvedValue({ found: [MOVIE], missingIds: [5] });
    const movies = await pageOf(await library("type=movie&path=/watched"));
    expect(movies.entries.map((entry) => entry.card)).toEqual([
      {
        kind: "title",
        name: "The Matrix",
        posterUrl: null,
        releaseDate: "1999-03-31",
      },
      { kind: "missing" },
    ]);

    rows([{ game_id: 1942, rating: null }]);
    getGamesByIds.mockResolvedValue({ found: [GAME], missingIds: [] });
    const games = await pageOf(await library("type=game&path=/finished"));
    expect(games.entries[0].card).toEqual({
      kind: "title",
      name: "The Witcher 3",
      coverUrl: null,
      releaseDate: "2015-05-19",
    });
  });

  it.each([
    "type=tv&path=/up-next",
    "type=movie&path=/watchlist",
    "type=movie&path=/watched",
    "type=game&path=/want-to-play",
    "type=game&path=/finished",
  ])(
    "answers lost access on %s with 404, and logs no database error",
    async (query) => {
      setDbResult({ data: null, error: { code: "BS005" }, count: null });
      const response = await library(query);
      expect(response.status).toBe(404);
      expect((await errorOf(response)).code).toBe("not_found");
      expect(logged()).not.toContain("db_error");
      expect(logged()).not.toContain(OWNER);
    },
  );

  it.each([
    ["type=tv&path=/up-next", [{ show_id: 1, seasons: "x" }]],
    ["type=movie&path=/watched", [{ movie_id: 1, rating: 11 }]],
    ["type=game&path=/want-to-play", [{ game_id: null, rating: null }]],
  ])("answers a row of another shape on %s with 500", async (query, data) => {
    rows(data);
    expect((await library(query)).status).toBe(500);
  });

  it("answers 500 when the read fails", async () => {
    setDbResult({ data: null, error: { code: "XX000" }, count: null });
    expect((await library("type=movie&path=/watched")).status).toBe(500);
    expect((await library("type=tv&path=/watched")).status).toBe(500);
  });

  it("refuses bad input before the database", async () => {
    expect((await library("type=tv&path=/up-next", "anna")).status).toBe(400);
    expect((await library("type=book&path=/up-next")).status).toBe(400);
    expect((await library("type=tv&path=/search")).status).toBe(400);
    expect((await library("type=tv&path=/up-next&page=0")).status).toBe(400);
    // A page the type does not have.
    expect((await library("type=tv&path=/playing")).status).toBe(404);
    verifyBearer.mockResolvedValue(null);
    expect(
      (await library("type=tv&path=/up-next", OWNER, VERSION)).status,
    ).toBe(401);
    expect(calls).toEqual([]);
  });
});

/** A date no test run reaches, so nothing here depends on today. */
const FUTURE = "2999-01-01";
const found = <T>(entries: [number, T][], missingIds: number[] = []) => ({
  found: new Map(entries),
  missingIds,
  failedIds: [] as number[],
});
const idsOf = async (response: Response) =>
  (await pageOf(response)).entries.map((entry) => entry.id);

describe("which titles a profile page holds, and in what order · AC-6", () => {
  it("orders Watched shows by watch order, not by last activity", async () => {
    const done = [season(2, 1, 3)];
    rows([
      { ...showRow(1, done), tracked_position: 1, watched_position: 3 },
      { ...showRow(2, done), tracked_position: 2, watched_position: 1 },
      { ...showRow(3, done), tracked_position: 3, watched_position: 2 },
    ]);
    getTvShowsSettled.mockResolvedValue(
      found([1, 2, 3].map((id) => [id, { id, ...SHOW }])),
    );
    expect(await idsOf(await library("type=tv&path=/watched"))).toEqual([
      2, 3, 1,
    ]);
  });

  it("orders Upcoming shows by air date, then by tracked order", async () => {
    const done = [season(2, 1, 3)];
    rows([
      { ...showRow(1, done), tracked_position: 3 },
      { ...showRow(2, done), tracked_position: 2 },
      { ...showRow(3, done), tracked_position: 1 },
      { ...showRow(4, done), tracked_position: 4 },
    ]);
    const airing = (id: number, airDate: string) => ({
      id,
      ...SHOW,
      status: "Returning Series",
      nextEpisodeToAir: { seasonNumber: 3, episodeNumber: 1, airDate },
    });
    getTvShowsSettled.mockResolvedValue(
      found([
        [1, airing(1, "2999-02-01")],
        [2, airing(2, "2999-03-01")],
        [3, airing(3, "2999-02-01")],
        [4, airing(4, FUTURE)],
      ]),
    );
    const page = await pageOf(await library("type=tv&path=/upcoming"));
    expect(page.entries.map((entry) => entry.id)).toEqual([4, 3, 1, 2]);
    expect(page.entries[0].card).toMatchObject({
      place: {
        page: "upcoming",
        airDate: FUTURE,
        next: { season: 3, episode: 1 },
      },
    });
  });

  it("splits planned movies by release day, a lost one last on Watchlist", async () => {
    rows([
      { movie_id: 5, rating: null },
      { movie_id: 1, rating: null },
      { movie_id: 2, rating: null },
      { movie_id: 603, rating: null },
    ]);
    getMoviesSettled.mockResolvedValue(
      found(
        [
          [1, { ...MOVIE, id: 1, releaseDate: "2999-05-01" }],
          [2, { ...MOVIE, id: 2, releaseDate: FUTURE }],
          [603, MOVIE],
        ],
        [5],
      ),
    );
    const list = await pageOf(await library("type=movie&path=/watchlist"));
    expect(list.entries.map(({ id, card }) => [id, card?.kind])).toEqual([
      [603, "title"],
      [5, "missing"],
    ]);
    expect(await idsOf(await library("type=movie&path=/coming-soon"))).toEqual([
      2, 1,
    ]);
    expect(calls).toContainEqual({ method: "eq", args: ["state", "planned"] });
  });

  it("splits Want to play games by release day", async () => {
    rows([1, 2, 1942].map((game_id) => ({ game_id, rating: null })));
    getGamesByIds.mockResolvedValue({
      found: [
        { ...GAME, id: 1, releaseDate: "2999-05-01" },
        { ...GAME, id: 2, releaseDate: FUTURE },
        GAME,
      ],
      missingIds: [],
    });
    expect(await idsOf(await library("type=game&path=/coming-soon"))).toEqual([
      2, 1,
    ]);
    expect(await idsOf(await library("type=game&path=/want-to-play"))).toEqual([
      1942,
    ]);
  });

  it.each([
    ["/playing", "playing"],
    ["/finished", "finished"],
    ["/want-to-play", "want_to_play"],
    ["/coming-soon", "want_to_play"],
  ])("reads games %s by the stored status %s", async (path, status) => {
    rows([]);
    getGamesByIds.mockResolvedValue({ found: [], missingIds: [] });
    await pageOf(await library(`type=game&path=${path}`));
    expect(calls).toContainEqual({ method: "eq", args: ["status", status] });
  });

  it.each([
    [
      "type=tv&path=/up-next",
      (id: number) => showRow(id, [], id),
      getTvShowsSettled,
    ],
    [
      "type=movie&path=/watchlist",
      (id: number) => ({ movie_id: id, rating: null }),
      getMoviesSettled,
    ],
    [
      "type=game&path=/want-to-play",
      (id: number) => ({ game_id: id, rating: null }),
      getGamesByIds,
    ],
  ])(
    "checks 500 titles on %s and says there are more",
    async (query, row, read) => {
      const answer = (n: number) =>
        rows(Array.from({ length: n }, (_, i) => row(i + 1)));
      // Empty: IGDB's batch gives a list, TMDB's settled ones a map.
      read.mockResolvedValue(
        read === getGamesByIds ? { found: [], missingIds: [] } : found([]),
      );

      answer(501);
      expect((await pageOf(await library(query))).capped).toBe(true);
      expect(read.mock.calls[0][0]).toHaveLength(500);
      expect(calls).toContainEqual({ method: "limit", args: [501] });

      answer(500);
      expect((await pageOf(await library(query))).capped).toBe(false);
    },
  );

  it("counts the shows the catalog failed on, and lists the rest", async () => {
    rows([showRow(1, []), showRow(2, [])]);
    getTvShowsSettled.mockResolvedValue({
      ...found([[1, { id: 1, ...SHOW }]]),
      failedIds: [2],
    });
    const page = await pageOf(await library("type=tv&path=/up-next"));
    expect(page).toMatchObject({ failedCount: 1, total: 1 });
    expect(page.entries.map((entry) => entry.id)).toEqual([1]);
  });

  // covers: spec 0044, AC-12: timeouts settle per title, so an outage never
  // throws; it must still read as one, never as an empty page.
  it.each(["/up-next", "/upcoming", "/watched"])(
    "answers 502 on shows %s when every title fails",
    async (path) => {
      rows([showRow(1, []), showRow(2, [])]);
      getTvShowsSettled.mockResolvedValue({ ...found([]), failedIds: [1, 2] });
      expect((await library(`type=tv&path=${path}`)).status).toBe(502);
    },
  );

  it("answers 502 on planned movies when every title fails", async () => {
    rows([{ movie_id: 603, rating: null }]);
    getMoviesSettled.mockResolvedValue({ ...found([]), failedIds: [603] });
    expect((await library("type=movie&path=/watchlist")).status).toBe(502);
  });

  it("answers a page past the end empty, with the real total", async () => {
    setDbResult(
      { data: null, error: { code: "PGRST103" }, count: null },
      { data: [], error: null, count: 55 },
    );
    getMovieSummaries.mockResolvedValue({ found: [], missingIds: [] });
    expect(
      await pageOf(await library("type=movie&path=/watched&page=9")),
    ).toMatchObject({ entries: [], total: 55, nextPage: null });
  });

  // covers: spec 0044, AC-13: the count is a second read, so it checks again.
  it.each([
    "type=movie&path=/watched&page=9",
    "type=game&path=/playing&page=9",
  ])(
    "answers 404 when access is lost before the count of %s",
    async (query) => {
      setDbResult(
        { data: null, error: { code: "PGRST103" }, count: null },
        { data: null, error: { code: "BS005" }, count: null },
      );
      expect((await library(query)).status).toBe(404);
    },
  );
});

describe("a database that cannot be reached · AC-17, AC-18", () => {
  it("answers 500 on both routes and logs no name or ID", async () => {
    verifyBearer.mockResolvedValue({
      userId: "user-a",
      client: {
        rpc: () => {
          throw new Error(`fetch failed for anna ${OWNER}`);
        },
      },
    });
    const responses = [
      await profile("anna"),
      await library("type=tv&path=/up-next"),
      await library("type=movie&path=/watchlist"),
      await library("type=movie&path=/watched"),
      await library("type=game&path=/want-to-play"),
      await library("type=game&path=/playing"),
    ];
    for (const response of responses) {
      expect(response.status).toBe(500);
      expect(response.headers.get("Cache-Control")).toBe("private, no-store");
      expect((await errorOf(response)).code).toBe("internal");
    }
    expect(logged()).not.toMatch(/anna|user-a/);
    expect(logged()).not.toContain(OWNER);
  });
});
