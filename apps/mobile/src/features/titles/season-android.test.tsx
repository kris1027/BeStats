import {
  CLEAR_RATING_LABEL,
  SEASON_PAGE_COPY,
} from "@bestats/core/tracking/messages";
import type { QueryClient } from "@tanstack/react-query";
import {
  fireEvent,
  screen,
  userEvent,
  within,
} from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { Platform } from "react-native";

import { SeasonScreen } from "@/features/titles/season-screen";
import {
  createApiMock,
  testQueryClient,
  titleWrapper,
} from "@/test-utils/title-harness";

/**
 * covers: prompts/mobile-native-controls-part-3.md at v0.0.105, decision 26 ("Android's
 * episode menu works"): on Android the season keeps React Native's list, and
 * a long press on an episode opens Material's menu with the same actions as
 * the iOS context menu, each calling the row's own write.
 */
const mockApi = createApiMock();
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  apiRequest: (...args: [string, unknown, Record<string, unknown>]) =>
    mockApi.handle(...args),
}));
jest.mock("@/lib/session", () => ({
  useSession: () => ({ session: { user: { email: "a@example.test" } } }),
}));
// Jest resolves the iOS files; this suite draws Android's.
jest.mock("@/features/cards/native/card-menu", () =>
  jest.requireActual("@/features/cards/native/card-menu.android"),
);
jest.mock("@/features/titles/native/episode-list", () =>
  jest.requireActual("@/features/titles/native/episode-list.android"),
);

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
  episodes: [episode(11, 1, "2011-04-17"), episode(13, 3, "2999-01-01")],
};

const SEASON_STATE_PATH = "/api/v1/me/shows/1399/seasons/1";
const TRACKED_AT = "2026-01-01T00:00:00+00:00";

let client: QueryClient;

async function openSeason() {
  await renderRouter(
    { "shows/[id]/season/[number]": SeasonScreen },
    { initialUrl: "/shows/1399/season/1", wrapper: titleWrapper(client) },
  );
}

/** The menu's enabled item names, in order. */
function menuItems(): string[] {
  return screen
    .getAllByRole("menuitem")
    .filter((item) => !item.props.accessibilityState.disabled)
    .map((item) => within(item).getByText(/./).props.children);
}

beforeEach(() => {
  jest.replaceProperty(Platform, "OS", "android");
  client = testQueryClient();
  mockApi.reset();
  mockApi.on("GET", "/api/v1/shows/1399", () => ({ seasons: [] }));
  mockApi.on("GET", "/api/v1/shows/1399/seasons/1", () => SEASON);
  mockApi.on("GET", SEASON_STATE_PATH, () => ({
    episodes: [{ episodeId: 11, watchedAt: TRACKED_AT, rating: 7 }],
  }));
});

afterEach(() => {
  jest.restoreAllMocks();
});

test("a long press opens Material's menu, whose Clear rating sends the row's write", async () => {
  mockApi.on("PUT", "/api/v1/me/episodes/11", () => ({
    ok: true,
    showTracked: false,
    newlyMarked: false,
    markedAt: null,
  }));
  await openSeason();
  await screen.findByRole("button", { name: "Mark Episode name 1 unwatched" });

  expect(screen.queryAllByRole("menuitem")).toEqual([]);
  await fireEvent(screen.getByText("Episode name 1"), "longPress");
  expect(menuItems()).toEqual([
    SEASON_PAGE_COPY.markUnwatched,
    "Rate",
    CLEAR_RATING_LABEL,
  ]);

  const clear = screen
    .getAllByRole("menuitem")
    .find((item) => within(item).queryByText(CLEAR_RATING_LABEL));
  if (!clear) throw new Error("Clear rating is missing");
  await userEvent.press(clear);
  expect(mockApi.callsTo("PUT", "/api/v1/me/episodes/11")[0].body).toEqual({
    showId: 1399,
    season: 1,
    rating: null,
  });
});

test("an upcoming episode's menu offers Rate alone", async () => {
  await openSeason();
  await screen.findByRole("button", { name: "Mark Episode name 1 unwatched" });

  await fireEvent(screen.getByText("Episode name 3"), "longPress");
  expect(menuItems()).toEqual(["Rate"]);
});
