import { formatAirDate } from "@bestats/core/format";
import {
  CLEAR_RATING_LABEL,
  DETAIL_PAGE_COPY,
  EPISODE_MARK_MESSAGES,
  SEASON_MESSAGES,
  SEASON_PAGE_COPY,
  SHOW_TRACKING_COPY,
} from "@bestats/core/tracking/messages";
import type { QueryClient } from "@tanstack/react-query";
import { screen, userEvent, within } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";

import { CAST_UNAVAILABLE } from "@/features/titles/cast-row";
import { SeasonScreen } from "@/features/titles/season-screen";
import { ShowScreen } from "@/features/titles/show-screen";
import { ApiError } from "@/lib/api";
import {
  createApiMock,
  testQueryClient,
  titleWrapper,
} from "@/test-utils/title-harness";

/**
 * covers: prompts/mobile-title-tracking.md at v0.0.105 decisions 6 and 7; spec 0033, AC-7
 * (Stop tracking and season writes offer Undo, posting the `show_tracking`
 * and `season` states to their restore routes), AC-14 (personal ratings read
 * "Not rated", never 0, apart from TMDB's); `lib/tracking/AGENTS.md`
 * (marking a season sends no ids, unmarking names the shown ones; an
 * upcoming episode with nothing stored cannot be marked, an undated one can;
 * an unmark keeps the score; a score on an unwatched episode marks it; a new
 * single mark offers Undo with its `markedAt`); AGENTS.md section 11 (a
 * refused write rolls back and says why)
 */
const mockApi = createApiMock();
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  apiRequest: (...args: [string, unknown, Record<string, unknown>]) =>
    mockApi.handle(...args),
}));

let mockSession: object | null = { user: { email: "a@example.test" } };
jest.mock("@/lib/session", () => ({
  useSession: () => ({ session: mockSession }),
}));

const SHOW = {
  id: 1399,
  name: "Game of Thrones",
  overview: "Nine noble families fight.",
  tagline: null,
  posterUrl: null,
  backdropUrl: null,
  firstAirDate: "2011-04-17",
  firstAirYear: 2011,
  lastAirDate: "2019-05-19",
  status: "Ended",
  inProduction: false,
  numberOfSeasons: 2,
  numberOfEpisodes: 20,
  genres: [],
  createdBy: [],
  tmdbRating: 8.4,
  tmdbVoteCount: 100,
  seasons: [
    {
      seasonNumber: 0,
      name: "Specials",
      episodeCount: 1,
      airDate: null,
      posterUrl: null,
      isSpecials: true,
    },
    {
      seasonNumber: 1,
      name: "Season 1",
      episodeCount: 3,
      airDate: "2011-04-17",
      posterUrl: null,
      isSpecials: false,
    },
    {
      seasonNumber: 2,
      name: "Season 2",
      episodeCount: 3,
      airDate: "2012-04-01",
      posterUrl: null,
      isSpecials: false,
    },
  ],
  lastEpisodeToAir: null,
  nextEpisodeToAir: null,
  originalLanguage: "en",
  type: "Scripted",
  networks: [{ id: 49, name: "HBO", logoUrl: null }],
  productionCompanies: [],
  cast: [
    {
      personId: 2,
      creditId: "c2",
      name: "Emilia Clarke",
      character: "Daenerys Targaryen",
      profileUrl: null,
      order: 0,
    },
  ],
};

const episode = (id: number, number: number, airDate: string | null) => ({
  id,
  seasonNumber: 1,
  episodeNumber: number,
  name: `Episode name ${number}`,
  overview: null,
  airDate,
  stillUrl: null,
  runtimeMinutes: 60,
  tmdbRating: null,
});

const SEASON = {
  show: { id: 1399, name: "Game of Thrones" },
  seasonNumber: 1,
  name: "Season 1",
  overview: null,
  airDate: "2011-04-17",
  posterUrl: null,
  episodes: [
    episode(11, 1, "2011-04-17"),
    episode(12, 2, "2011-04-24"),
    episode(13, 3, "2999-01-01"),
    episode(14, 4, null),
  ],
};

const SHOW_STATE_PATH = "/api/v1/me/titles?ids=tv:1399";
const SEASON_STATE_PATH = "/api/v1/me/shows/1399/seasons/1";
const TRACKED_AT = "2026-01-01T00:00:00+00:00";

let client: QueryClient;
let showState: Record<string, unknown>;
let seasonRows: {
  episodeId: number;
  watchedAt: string | null;
  rating: number | null;
}[];

async function openShow() {
  await renderRouter(
    {
      "shows/[id]": ShowScreen,
      "shows/[id]/season/[number]": SeasonScreen,
    },
    { initialUrl: "/shows/1399", wrapper: titleWrapper(client) },
  );
}

async function openSeason() {
  await renderRouter(
    { "shows/[id]/season/[number]": SeasonScreen },
    { initialUrl: "/shows/1399/season/1", wrapper: titleWrapper(client) },
  );
}

beforeEach(() => {
  client = testQueryClient();
  mockApi.reset();
  mockSession = { user: { email: "a@example.test" } };
  showState = {
    tracked: true,
    progress: { kind: "counted", watched: 1, total: 2, next: null },
    seasonRatings: [],
    showRating: null,
    place: { page: "watchlist", next: { season: 1, episode: 2 } },
    seasonProgress: [{ seasonNumber: 1, watched: 1, aired: 2 }],
  };
  seasonRows = [];
  mockApi.on("GET", "/api/v1/shows/1399", () => SHOW);
  mockApi.on("GET", "/api/v1/shows/1399/seasons/1", () => SEASON);
  mockApi.on("GET", SHOW_STATE_PATH, () => ({ "tv:1399": showState }));
  mockApi.on("GET", SEASON_STATE_PATH, () => ({ episodes: seasonRows }));
});

test("shows progress, an unrated show as Not rated, and Specials last", async () => {
  await openShow();
  expect(
    await screen.findByText(DETAIL_PAGE_COPY.episodesOf(1, 2)),
  ).toBeOnTheScreen();
  expect(
    screen.getByLabelText(`${DETAIL_PAGE_COPY.showRating}: Not rated`),
  ).toBeOnTheScreen();
  expect(
    screen.getByLabelText(/^TMDB rating 8\.4 out of 10/),
  ).toBeOnTheScreen();
  // The size cell counts aired regular episodes (decision 6).
  expect(screen.getByLabelText("2 episodes aired")).toBeOnTheScreen();
  const rows = screen.getAllByLabelText(/^(Season \d|Specials),/);
  expect(
    rows.map((row) => String(row.props.accessibilityLabel).split(",")[0]),
  ).toEqual(["Season 1", "Season 2", "Specials"]);
});

test("shows the tagline, italic, only when TMDB has one", async () => {
  // prompts/mobile-look-verify-extras.md at v0.0.105, decision 1
  mockApi.on("GET", "/api/v1/shows/1399", () => ({
    ...SHOW,
    tagline: "Winter is coming.",
  }));
  await openShow();
  const tagline = await screen.findByText("Winter is coming.");
  expect(tagline.props.className).toContain("italic");
});

test("shows no tagline line when TMDB has none", async () => {
  await openShow();
  await screen.findByText(DETAIL_PAGE_COPY.episodesOf(1, 2));
  expect(screen.queryByText("Winter is coming.")).toBeNull();
});

test("Stop tracking offers Undo that posts the show_tracking state", async () => {
  mockApi.on("DELETE", "/api/v1/me/shows/1399/tracking", () => {
    showState = { ...showState, tracked: false };
    return { ok: true, undo: { trackedAt: TRACKED_AT } };
  });
  mockApi.on("POST", "/api/v1/me/shows/1399/tracking/restore", () => {
    showState = { ...showState, tracked: true };
    return { ok: true };
  });
  const user = userEvent.setup();
  await openShow();
  await user.press(
    await screen.findByRole("button", {
      name: SHOW_TRACKING_COPY.stopLabel("Game of Thrones"),
    }),
  );
  expect(
    await screen.findByText(SHOW_TRACKING_COPY.stopped("Game of Thrones")),
  ).toBeOnTheScreen();
  expect(
    await screen.findByText(SHOW_TRACKING_COPY.trackShow),
  ).toBeOnTheScreen();
  await user.press(screen.getByRole("button", { name: "Undo" }));
  expect(
    mockApi.callsTo("POST", "/api/v1/me/shows/1399/tracking/restore")[0].body,
  ).toEqual({
    cleared: {
      kind: "show_tracking",
      showId: 1399,
      undo: { trackedAt: TRACKED_AT },
    },
  });
  expect(
    await screen.findByText(SHOW_TRACKING_COPY.tracking),
  ).toBeOnTheScreen();
});

test("Mark season watched sends no ids and offers Undo", async () => {
  mockApi.on("PUT", "/api/v1/me/shows/1399/seasons/1/watched", () => {
    seasonRows = [
      { episodeId: 11, watchedAt: TRACKED_AT, rating: null },
      { episodeId: 12, watchedAt: TRACKED_AT, rating: null },
    ];
    return {
      ok: true,
      showTracked: false,
      undo: { kind: "unmark", episodeIds: [11, 12] },
    };
  });
  mockApi.on("POST", "/api/v1/me/shows/1399/seasons/1/watched/restore", () => {
    seasonRows = [];
    return { ok: true, showTracked: false };
  });
  const user = userEvent.setup();
  await openSeason();
  await user.press(
    await screen.findByRole("button", { name: "Mark Season 1 watched" }),
  );
  expect(
    mockApi.callsTo("PUT", "/api/v1/me/shows/1399/seasons/1/watched")[0].body,
  ).toEqual({ watched: true });
  expect(await screen.findByText(SEASON_MESSAGES.marked(2))).toBeOnTheScreen();
  expect(screen.getByText("2 of 2 watched")).toBeOnTheScreen();
  await user.press(screen.getByRole("button", { name: "Undo" }));
  expect(
    mockApi.callsTo(
      "POST",
      "/api/v1/me/shows/1399/seasons/1/watched/restore",
    )[0].body,
  ).toEqual({
    cleared: {
      kind: "season",
      showId: 1399,
      seasonNumber: 1,
      undo: { kind: "unmark", episodeIds: [11, 12] },
    },
  });
  expect(await screen.findByText("0 of 2 watched")).toBeOnTheScreen();
});

test("unmarking the season names the episodes shown", async () => {
  seasonRows = [
    { episodeId: 11, watchedAt: TRACKED_AT, rating: 7 },
    { episodeId: 12, watchedAt: TRACKED_AT, rating: null },
  ];
  mockApi.on("PUT", "/api/v1/me/shows/1399/seasons/1/watched", () => ({
    ok: true,
    showTracked: false,
    undo: null,
  }));
  const user = userEvent.setup();
  await openSeason();
  await user.press(
    await screen.findByRole("button", { name: "Mark Season 1 watched" }),
  );
  expect(
    mockApi.callsTo("PUT", "/api/v1/me/shows/1399/seasons/1/watched")[0].body,
  ).toEqual({ watched: false, episodeIds: [11, 12, 13, 14] });
});

test("unmarking the season offers Undo that restores the marks", async () => {
  seasonRows = [
    { episodeId: 11, watchedAt: TRACKED_AT, rating: 7 },
    { episodeId: 12, watchedAt: TRACKED_AT, rating: null },
  ];
  const entries = [
    { episodeId: 11, watchedAt: TRACKED_AT },
    { episodeId: 12, watchedAt: TRACKED_AT },
  ];
  mockApi.on("PUT", "/api/v1/me/shows/1399/seasons/1/watched", () => {
    seasonRows = [{ episodeId: 11, watchedAt: null, rating: 7 }];
    return { ok: true, showTracked: false, undo: { kind: "restore", entries } };
  });
  mockApi.on("POST", "/api/v1/me/shows/1399/seasons/1/watched/restore", () => {
    seasonRows = [
      { episodeId: 11, watchedAt: TRACKED_AT, rating: 7 },
      { episodeId: 12, watchedAt: TRACKED_AT, rating: null },
    ];
    return { ok: true, showTracked: false };
  });
  const user = userEvent.setup();
  await openSeason();
  await user.press(
    await screen.findByRole("button", { name: "Mark Season 1 watched" }),
  );
  expect(
    await screen.findByText(SEASON_MESSAGES.unmarked(2)),
  ).toBeOnTheScreen();
  expect(screen.getByText("0 of 2 watched")).toBeOnTheScreen();
  await user.press(screen.getByRole("button", { name: "Undo" }));
  expect(
    mockApi.callsTo(
      "POST",
      "/api/v1/me/shows/1399/seasons/1/watched/restore",
    )[0].body,
  ).toEqual({
    cleared: {
      kind: "season",
      showId: 1399,
      seasonNumber: 1,
      undo: { kind: "restore", entries },
    },
  });
  expect(await screen.findByText("2 of 2 watched")).toBeOnTheScreen();
});

test("a new episode mark offers Undo that clears that mark", async () => {
  mockApi.on("PUT", "/api/v1/me/episodes/11", () => {
    seasonRows = [{ episodeId: 11, watchedAt: TRACKED_AT, rating: null }];
    return {
      ok: true,
      showTracked: false,
      newlyMarked: true,
      markedAt: TRACKED_AT,
    };
  });
  mockApi.on("POST", "/api/v1/me/episodes/11/restore", () => {
    seasonRows = [{ episodeId: 11, watchedAt: null, rating: null }];
    return { ok: true, showTracked: false };
  });
  const user = userEvent.setup();
  await openSeason();
  await user.press(
    await screen.findByRole("button", { name: "Mark Episode name 1 watched" }),
  );
  expect(
    await screen.findByText(EPISODE_MARK_MESSAGES.marked("Episode name 1")),
  ).toBeOnTheScreen();
  await user.press(screen.getByRole("button", { name: "Undo" }));
  expect(
    mockApi.callsTo("POST", "/api/v1/me/episodes/11/restore")[0].body,
  ).toEqual({
    cleared: {
      kind: "episode",
      showId: 1399,
      episodeId: 11,
      markedAt: TRACKED_AT,
    },
  });
  expect(await screen.findByText("0 of 2 watched")).toBeOnTheScreen();
});

test("a mark the episode already had offers no Undo", async () => {
  mockApi.on("PUT", "/api/v1/me/episodes/11", () => {
    // Another device marked it first, so this call made no new mark.
    seasonRows = [{ episodeId: 11, watchedAt: TRACKED_AT, rating: null }];
    return { ok: true, showTracked: false, newlyMarked: false, markedAt: null };
  });
  const user = userEvent.setup();
  await openSeason();
  await user.press(
    await screen.findByRole("button", { name: "Mark Episode name 1 watched" }),
  );
  expect(await screen.findByText("1 of 2 watched")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
});

test("a score on an unwatched episode marks it too", async () => {
  mockApi.on("PUT", "/api/v1/me/episodes/12", () => new Promise(() => {}));
  const user = userEvent.setup();
  await openSeason();
  await user.press(
    await screen.findByRole("button", {
      name: "Your score for Episode name 2: Not rated",
    }),
  );
  await user.press(
    await screen.findByRole("button", { name: "Score Episode name 2 8" }),
  );
  expect(mockApi.callsTo("PUT", "/api/v1/me/episodes/12")[0].body).toEqual({
    showId: 1399,
    season: 1,
    rating: 8,
  });
  // Now watched, its swipe action says what it does next: unmark it.
  const action = screen.getByRole("button", {
    name: "Mark Episode name 2 unwatched",
  });
  expect(
    within(action).getByText(SEASON_PAGE_COPY.markUnwatched),
  ).toBeOnTheScreen();
  expect(screen.getByText("1 of 2 watched")).toBeOnTheScreen();
});

test("an undated episode can be marked, as no date says it is future", async () => {
  mockApi.on("PUT", "/api/v1/me/episodes/14", () => new Promise(() => {}));
  const user = userEvent.setup();
  await openSeason();
  const button = await screen.findByRole("button", {
    name: "Mark Episode name 4 watched",
  });
  expect(screen.getByText(/Air date not announced/)).toBeOnTheScreen();
  await user.press(button);
  expect(mockApi.callsTo("PUT", "/api/v1/me/episodes/14")[0].body).toEqual({
    showId: 1399,
    season: 1,
    watched: true,
  });
});

test("an upcoming episode with nothing stored cannot be marked", async () => {
  await openSeason();
  await screen.findByRole("button", { name: "Mark Season 1 watched" });
  expect(
    screen.queryByRole("button", { name: "Mark Episode name 3 watched" }),
  ).toBeNull();
  expect(
    screen.getByText(
      SEASON_PAGE_COPY.airs(formatAirDate("2999-01-01") ?? "missing"),
    ),
  ).toBeOnTheScreen();
});

test("unmarking an episode keeps its score", async () => {
  seasonRows = [{ episodeId: 11, watchedAt: TRACKED_AT, rating: 9 }];
  mockApi.on("PUT", "/api/v1/me/episodes/11", () => new Promise(() => {}));
  const user = userEvent.setup();
  await openSeason();
  await user.press(
    await screen.findByRole("button", {
      name: "Mark Episode name 1 unwatched",
    }),
  );
  expect(mockApi.callsTo("PUT", "/api/v1/me/episodes/11")[0].body).toEqual({
    showId: 1399,
    season: 1,
    watched: false,
  });
  expect(
    screen.getByRole("button", { name: "Your score for Episode name 1: 9" }),
  ).toBeOnTheScreen();
  expect(
    screen.getByLabelText("Your season rating 9.0 from 1 rated episode"),
  ).toBeOnTheScreen();
});

test("a refused episode mark rolls back and says why", async () => {
  mockApi.on("PUT", "/api/v1/me/episodes/12", () => {
    throw new ApiError(502, "catalog_unavailable", "Couldn't reach TMDB.");
  });
  const user = userEvent.setup();
  await openSeason();
  await user.press(
    await screen.findByRole("button", { name: "Mark Episode name 2 watched" }),
  );
  expect(await screen.findByText("Couldn't reach TMDB.")).toBeOnTheScreen();
  const row = screen.getByRole("button", {
    name: "Mark Episode name 2 watched",
  });
  expect(within(row).getByText("Mark watched")).toBeOnTheScreen();
});

test("the show lists its cast, Created by and the Facts", async () => {
  await openShow();
  expect(
    await screen.findByLabelText("Emilia Clarke as Daenerys Targaryen"),
  ).toBeOnTheScreen();
  expect(screen.getByLabelText("Networks: HBO")).toBeOnTheScreen();
  expect(screen.getByLabelText("Type: Scripted")).toBeOnTheScreen();
  expect(screen.queryByLabelText(/^Production companies/)).toBeNull();
  // No creator from TMDB, so no Created by line rather than an empty one.
  expect(screen.queryByText(/Created by/)).toBeNull();
});

test("a failed cast read keeps the show and says so under Cast", async () => {
  mockApi.on("GET", "/api/v1/shows/1399", () => ({ ...SHOW, cast: null }));
  await openShow();
  expect(await screen.findByText(CAST_UNAVAILABLE)).toBeOnTheScreen();
  expect(screen.getByText("Nine noble families fight.")).toBeOnTheScreen();
  expect(screen.getByLabelText("Networks: HBO")).toBeOnTheScreen();
});

test("swiping an aired episode sends the button's request and toast", async () => {
  mockApi.on("PUT", "/api/v1/me/episodes/11", () => ({
    ok: true,
    showTracked: false,
    newlyMarked: true,
    markedAt: TRACKED_AT,
  }));
  const user = userEvent.setup();
  await openSeason();
  await screen.findByRole("button", { name: "Mark Episode name 1 watched" });
  // Episodes 1, 2 and the undated 4 can be marked; the upcoming 3 cannot,
  // so only three rows have a trailing Watched swipe. Every row can be rated.
  const marks = screen.getAllByTestId("swipe-actions-trailing");
  expect(marks).toHaveLength(3);
  expect(screen.getAllByTestId("swipe-actions-leading")).toHaveLength(4);
  await user.press(within(marks[0]).getByRole("button"));
  expect(mockApi.callsTo("PUT", "/api/v1/me/episodes/11")[0].body).toEqual({
    showId: 1399,
    season: 1,
    watched: true,
  });
  expect(
    await screen.findByText(EPISODE_MARK_MESSAGES.marked("Episode name 1")),
  ).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Undo" })).toBeOnTheScreen();
});

test("the leading swipe opens the score sheet and its score is the button's write", async () => {
  mockApi.on("PUT", "/api/v1/me/episodes/12", () => ({
    ok: true,
    showTracked: false,
    newlyMarked: true,
    markedAt: TRACKED_AT,
  }));
  const user = userEvent.setup();
  await openSeason();
  await screen.findByRole("button", { name: "Mark Episode name 1 watched" });
  const rates = screen.getAllByTestId("swipe-actions-leading");
  await user.press(within(rates[1]).getByRole("button"));
  await user.press(
    await screen.findByRole("button", { name: "Score Episode name 2 8" }),
  );
  expect(mockApi.callsTo("PUT", "/api/v1/me/episodes/12")[0].body).toEqual({
    showId: 1399,
    season: 1,
    rating: 8,
  });
});

test("a long press offers Watched, Rate and Clear rating, each with its write", async () => {
  seasonRows = [{ episodeId: 11, watchedAt: TRACKED_AT, rating: 7 }];
  mockApi.on("PUT", "/api/v1/me/episodes/11", () => ({
    ok: true,
    showTracked: false,
    newlyMarked: false,
    markedAt: null,
  }));
  const user = userEvent.setup();
  await openSeason();
  await screen.findByRole("button", { name: "Mark Episode name 1 unwatched" });
  const [first] = screen.getAllByTestId("context-menu-trigger");
  await user.longPress(first);
  const menu = screen.getByRole("menu");
  expect(
    within(menu).getByRole("button", { name: SEASON_PAGE_COPY.markUnwatched }),
  ).toBeOnTheScreen();
  expect(within(menu).getByRole("button", { name: "Rate" })).toBeOnTheScreen();
  await user.press(
    within(menu).getByRole("button", { name: CLEAR_RATING_LABEL }),
  );
  expect(mockApi.callsTo("PUT", "/api/v1/me/episodes/11")[0].body).toEqual({
    showId: 1399,
    season: 1,
    rating: null,
  });
});

test("an upcoming episode's menu offers no Watched and no Clear rating", async () => {
  await openSeason();
  await screen.findByRole("button", { name: "Mark Episode name 1 watched" });
  const triggers = screen.getAllByTestId("context-menu-trigger");
  // Episode 3 airs in 2999.
  await userEvent.longPress(triggers[2]);
  const menu = screen.getByRole("menu");
  expect(within(menu).getAllByRole("button")).toHaveLength(1);
  expect(within(menu).getByRole("button", { name: "Rate" })).toBeOnTheScreen();
});

test("signed out, the show sends no private request", async () => {
  mockSession = null;
  await openShow();
  expect(await screen.findByText("Sign in to track")).toBeOnTheScreen();
  expect(
    mockApi.calls.filter((call) => call.path.startsWith("/api/v1/me/")),
  ).toEqual([]);
});

test("signed out, the season lists its episodes and sends no private request", async () => {
  mockSession = null;
  await openSeason();
  expect(await screen.findByText("Episode name 1")).toBeOnTheScreen();
  expect(screen.getByText(/^E1 · /)).toBeOnTheScreen();
  expect(screen.getByText("Sign in to track")).toBeOnTheScreen();
  expect(screen.queryByTestId("swipe-actions-trailing")).toBeNull();
  expect(screen.queryByTestId("context-menu-trigger")).toBeNull();
  expect(
    mockApi.calls.filter((call) => call.path.startsWith("/api/v1/me/")),
  ).toEqual([]);
});

test("the toolbar's Next season replaces the season", async () => {
  mockApi.on("GET", "/api/v1/shows/1399/seasons/2", () => ({
    ...SEASON,
    seasonNumber: 2,
    name: "Season 2",
    episodes: [],
  }));
  mockApi.on("GET", "/api/v1/me/shows/1399/seasons/2", () => ({
    episodes: [],
  }));
  const user = userEvent.setup();
  await openSeason();
  // Season 1's neighbours: Specials before it, Season 2 after.
  await user.press(
    await screen.findByRole("button", { name: "Next season, Season 2" }),
  );
  expect(
    await screen.findByRole("button", { name: "Previous season, Season 1" }),
  ).toBeOnTheScreen();
});

test("a season row reads as one sentence with your rating and opens the season", async () => {
  showState = {
    ...showState,
    seasonRatings: [{ seasonNumber: 1, mean: 7.5, ratedEpisodes: 2 }],
  };
  const user = userEvent.setup();
  await openShow();
  const row = await screen.findByRole("button", {
    name: /^Season 1, .*your season rating 7\.5$/,
  });
  expect(screen.getByRole("button", { name: /^Specials/ })).toBeOnTheScreen();
  await user.press(row);
  expect(screen).toHavePathname("/shows/1399/season/1");
});

/**
 * covers: prompts/media-detail-redesign.md, AC-4 and AC-5 (the Up next card
 * follows the server's place and marks its episode with Undo; season rows
 * show their progress)
 */
test("Up next marks the placed episode watched and offers Undo", async () => {
  mockApi.on("PUT", "/api/v1/me/episodes/12", () => ({
    ok: true,
    showTracked: true,
    newlyMarked: true,
    markedAt: TRACKED_AT,
  }));
  mockApi.on("POST", "/api/v1/me/episodes/12/restore", () => ({
    ok: true,
    showTracked: true,
  }));
  const user = userEvent.setup();
  await openShow();
  expect(await screen.findByText("S01E02")).toBeOnTheScreen();
  await user.press(
    await screen.findByRole("button", {
      name: DETAIL_PAGE_COPY.markNextLabel("S01E02", "Game of Thrones"),
    }),
  );
  expect(mockApi.callsTo("PUT", "/api/v1/me/episodes/12")[0].body).toEqual({
    showId: 1399,
    season: 1,
    watched: true,
  });
  expect(
    await screen.findByText(EPISODE_MARK_MESSAGES.marked("Episode name 2")),
  ).toBeOnTheScreen();
  await user.press(screen.getByRole("button", { name: "Undo" }));
  expect(
    mockApi.callsTo("POST", "/api/v1/me/episodes/12/restore")[0].body,
  ).toEqual({
    cleared: {
      kind: "episode",
      showId: 1399,
      episodeId: 12,
      markedAt: TRACKED_AT,
    },
  });
});

test("a caught up show says so, with no mark button", async () => {
  showState = { ...showState, place: { page: "watched", label: "caught_up" } };
  await openShow();
  expect(await screen.findByText(DETAIL_PAGE_COPY.caughtUp)).toBeOnTheScreen();
  expect(
    screen.queryByRole("button", { name: /^Mark S\d+E\d+ of/ }),
  ).toBeNull();
});

test("an untracked show has no Up next card", async () => {
  showState = { ...showState, tracked: false, place: null };
  await openShow();
  expect(
    await screen.findByText(SHOW_TRACKING_COPY.trackShow),
  ).toBeOnTheScreen();
  expect(screen.queryByText(DETAIL_PAGE_COPY.upNext)).toBeNull();
});

test("a season row reads its progress", async () => {
  await openShow();
  expect(
    await screen.findByLabelText(/^Season 1, .*1 of 2 watched/),
  ).toBeOnTheScreen();
});
