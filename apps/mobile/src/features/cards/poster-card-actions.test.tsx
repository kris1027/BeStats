import type { V1CatalogItem } from "@bestats/core/api/v1/browse";
import type { LibraryType } from "@bestats/core/catalog/media-type";
import {
  GAME_UNDO_MESSAGES,
  MOVIE_CLEARED_MESSAGES,
  SHOW_TRACKING_COPY,
  TRACKING_MESSAGES,
} from "@bestats/core/tracking/messages";
import {
  act,
  fireEvent,
  screen,
  userEvent,
  waitFor,
  within,
} from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { Platform } from "react-native";

import { PosterGrid } from "@/features/cards/poster-grid";
import { ApiError } from "@/lib/api";
import {
  createApiMock,
  testQueryClient,
  titleWrapper,
} from "@/test-utils/title-harness";

/**
 * covers: prompts/mobile-look-card-actions.md at v0.0.105, R1 (the card shows the user's
 * own marks), R2 and R3 (the menu's actions reach screen readers and, on
 * Android, a long press alert), R4 (a removal offers Undo), R5 (a refused
 * write goes back with the server's message), R6 (one state read per page
 * of cards) and R7 (signed out, the plain card with no actions)
 */
const mockApi = createApiMock();
// Jest resolves the iOS files; the Android tests need the Android menu.
jest.mock("@/features/cards/native/card-menu", () =>
  jest.requireActual("@/features/cards/native/card-menu.android"),
);
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  apiRequest: (...args: [string, unknown, Record<string, unknown>]) =>
    mockApi.handle(...args),
}));

let mockSession: object | null = { user: { email: "a@example.test" } };
jest.mock("@/lib/session", () => ({
  useSession: () => ({ session: mockSession }),
}));

const WATCHED_AT = "2026-11-01T10:00:00.000Z";

function item(id: number, title: string): V1CatalogItem {
  return {
    id,
    title,
    year: 1999,
    releaseDate: "1999-03-31",
    posterUrl: null,
    communityRating: 8.2,
  };
}

const MOVIES = [item(603, "The Matrix"), item(604, "The Matrix Reloaded")];
const MOVIES_PATH = "/api/v1/me/titles?ids=movie:603,movie:604";

async function openGrid(type: LibraryType, items: V1CatalogItem[]) {
  const client = testQueryClient();
  function Grid() {
    return <PosterGrid items={items} type={type} accessibilityLabel="Grid" />;
  }
  await renderRouter(
    {
      index: Grid,
      "movies/[id]": () => null,
      "shows/[id]": () => null,
      "games/[id]": () => null,
    },
    { initialUrl: "/", wrapper: titleWrapper(client) },
  );
  return client;
}

const card = (name: RegExp) => screen.findByRole("link", { name });

/** The card once its state has been read and its actions wired. */
function readyCard(name: RegExp) {
  return waitFor(() => {
    const found = screen.getByRole("link", { name });
    expect(found.props.accessibilityActions.length).toBeGreaterThan(0);
    return found;
  });
}

/**
 * The card once its menu offers exactly `actions`: a planned movie or a
 * listed game shows the same face as before, so its menu says what changed.
 */
function actionsOf(name: RegExp, actions: { name: string; label: string }[]) {
  return waitFor(() => {
    const found = screen.getByRole("link", { name });
    expect(found.props.accessibilityActions).toEqual(actions);
    return found;
  });
}

function act11y(element: ReturnType<typeof screen.getByRole>, name: string) {
  fireEvent(element, "accessibilityAction", {
    nativeEvent: { actionName: name },
  });
}

beforeEach(() => {
  mockApi.reset();
  mockSession = { user: { email: "a@example.test" } };
});

test("reads every card's state in one request and shows the marks", async () => {
  mockApi.on("GET", MOVIES_PATH, () => ({
    "movie:603": { planned: true, watchedAt: null, rating: null },
    "movie:604": { planned: false, watchedAt: WATCHED_AT, rating: 8 },
  }));
  await openGrid("movie", MOVIES);

  // Each card shows its library page's face (prompts/mobile-card-parity.md):
  // a planned movie the TMDB rating, a watched one the user's score.
  expect(await card(/^The Matrix, 1999, TMDB rating 8\.2$/)).toBeTruthy();
  expect(await card(/^The Matrix Reloaded, 1999, Your score 8$/)).toBeTruthy();
  expect(screen.getByText("8")).toBeOnTheScreen();
  expect(mockApi.callsTo("GET", MOVIES_PATH)).toHaveLength(1);
  expect(
    mockApi.calls.filter((call) => call.path.startsWith("/api/v1/me/titles")),
  ).toHaveLength(1);
});

test("offers the menu's actions to screen readers, and Plan writes at once", async () => {
  let planned = false;
  mockApi.on("GET", MOVIES_PATH, () => ({
    "movie:603": { planned, watchedAt: null, rating: null },
    "movie:604": { planned: false, watchedAt: null, rating: null },
  }));
  mockApi.on("GET", "/api/v1/me/titles?ids=movie:603", () => ({
    "movie:603": { planned, watchedAt: null, rating: null },
  }));
  mockApi.on("PUT", "/api/v1/me/movies/603/watchlist", () => {
    planned = true;
    return { ok: true };
  });
  await openGrid("movie", MOVIES);

  const matrix = await readyCard(/^The Matrix, 1999, TMDB rating 8\.2$/);
  expect(matrix.props.accessibilityActions).toEqual([
    { name: "plan", label: "Plan" },
    { name: "watched", label: "Mark watched" },
  ]);
  await act(async () => act11y(matrix, "plan"));

  await actionsOf(/^The Matrix, /, [
    { name: "plan", label: "Remove from plan" },
    { name: "watched", label: "Mark watched" },
  ]);
  expect(
    mockApi.callsTo("PUT", "/api/v1/me/movies/603/watchlist")[0]?.body,
  ).toEqual({ planned: true });
});

test("removing a watch mark offers Undo, which brings mark and score back", async () => {
  let state = {
    planned: false,
    watchedAt: WATCHED_AT as string | null,
    rating: 8 as number | null,
  };
  mockApi.on("GET", MOVIES_PATH, () => ({
    "movie:603": state,
    "movie:604": { planned: false, watchedAt: null, rating: null },
  }));
  mockApi.on("GET", "/api/v1/me/titles?ids=movie:603", () => ({
    "movie:603": state,
  }));
  mockApi.on("PUT", "/api/v1/me/movies/603/watched", () => {
    state = { planned: false, watchedAt: null, rating: null };
    return { ok: true, cleared: { watchedAt: WATCHED_AT, rating: 8 } };
  });
  mockApi.on("POST", "/api/v1/me/movies/603/watched/restore", () => {
    state = { planned: false, watchedAt: WATCHED_AT, rating: 8 };
    return { ok: true };
  });
  const user = userEvent.setup();
  await openGrid("movie", MOVIES);

  const matrix = await card(/^The Matrix, 1999, Your score 8$/);
  await act(async () => act11y(matrix, "watched"));
  expect(
    await screen.findByText(MOVIE_CLEARED_MESSAGES.unwatched),
  ).toBeOnTheScreen();
  expect(await card(/^The Matrix, 1999, TMDB rating 8\.2$/)).toBeTruthy();

  await user.press(screen.getByRole("button", { name: "Undo" }));
  expect(
    mockApi.callsTo("POST", "/api/v1/me/movies/603/watched/restore")[0]?.body,
  ).toEqual({
    cleared: {
      kind: "movie_watched",
      movieId: 603,
      watchedAt: WATCHED_AT,
      rating: 8,
    },
  });
  expect(await card(/^The Matrix, 1999, Your score 8$/)).toBeTruthy();
});

test("a refused write puts the card back and says why", async () => {
  mockApi.on("GET", MOVIES_PATH, () => ({
    "movie:603": { planned: false, watchedAt: null, rating: null },
    "movie:604": { planned: false, watchedAt: null, rating: null },
  }));
  mockApi.on("GET", "/api/v1/me/titles?ids=movie:603", () => ({
    "movie:603": { planned: false, watchedAt: null, rating: null },
  }));
  mockApi.on("PUT", "/api/v1/me/movies/603/watchlist", () => {
    throw new ApiError(500, "internal", TRACKING_MESSAGES.write_failed);
  });
  await openGrid("movie", MOVIES);

  await act(async () =>
    act11y(await readyCard(/^The Matrix, 1999, TMDB rating 8\.2$/), "plan"),
  );
  expect(
    await screen.findByText(TRACKING_MESSAGES.write_failed),
  ).toBeOnTheScreen();
  expect(await card(/^The Matrix, 1999, TMDB rating 8\.2$/)).toBeTruthy();
});

test("Stop tracking a show keeps its history and offers Undo", async () => {
  const show = {
    tracked: true,
    progress: null,
    seasonRatings: [],
    showRating: 7.5,
    place: { page: "watched", label: "finished" },
  };
  mockApi.on("GET", "/api/v1/me/titles?ids=tv:1399", () => ({
    "tv:1399": show,
  }));
  mockApi.on("DELETE", "/api/v1/me/shows/1399/tracking", () => ({
    ok: true,
    undo: { trackedAt: WATCHED_AT },
  }));
  await openGrid("tv", [item(1399, "Game of Thrones")]);

  const got = await card(/^Game of Thrones, 1999, Your show rating 7\.5$/);
  expect(got.props.accessibilityActions).toEqual([
    { name: "tracking", label: "Stop tracking" },
  ]);
  await act(async () => act11y(got, "tracking"));
  expect(
    await screen.findByText(SHOW_TRACKING_COPY.stopped("Game of Thrones")),
  ).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Undo" })).toBeOnTheScreen();
});

test("an Upcoming planned movie shows its release date and no TMDB badge, as the web does", async () => {
  const path = "/api/v1/me/titles?ids=movie:900";
  mockApi.on("GET", path, () => ({
    "movie:900": { planned: true, watchedAt: null, rating: null },
  }));
  await openGrid("movie", [
    { ...item(900, "Dune: Part Three"), releaseDate: "2099-12-18" },
  ]);

  const dune = await card(/^Dune: Part Three, 1999, Releases [^,]*, \d{4}$/);
  expect(dune.props.accessibilityLabel).not.toMatch(/TMDB/);
  expect(screen.queryByText("TMDB")).toBeNull();
});

test("Want to play and Remove on a game card; Remove offers Undo", async () => {
  const previous = {
    status: "want_to_play",
    rating: null,
    addedAt: "2026-01-01T00:00:00+00:00",
    startedAt: null,
    finishedAt: null,
  };
  let status: string | null = null;
  const path = "/api/v1/me/titles?ids=game:1942";
  mockApi.on("GET", path, () => ({ "game:1942": { status, rating: null } }));
  mockApi.on("PUT", "/api/v1/me/games/1942", () => {
    status = "want_to_play";
    return { ok: true };
  });
  mockApi.on("DELETE", "/api/v1/me/games/1942", () => {
    status = null;
    return {
      ok: true,
      undo: {
        kind: "removed",
        previous,
        removedAt: "2026-02-01T00:00:00+00:00",
      },
    };
  });
  mockApi.on("POST", "/api/v1/me/games/1942/restore", () => {
    status = "want_to_play";
    return { ok: true };
  });
  const user = userEvent.setup();
  await openGrid("game", [item(1942, "The Witcher 3")]);

  const witcher = await readyCard(
    /^The Witcher 3, 1999, IGDB community rating 8\.2$/,
  );
  expect(witcher.props.accessibilityActions).toEqual([
    { name: "status", label: "Want to play" },
  ]);
  await act(async () => act11y(witcher, "status"));
  expect(mockApi.callsTo("PUT", "/api/v1/me/games/1942")[0]?.body).toEqual({
    status: "want_to_play",
  });

  const wanted = await actionsOf(/^The Witcher 3, /, [
    { name: "status", label: "Remove from your games" },
  ]);
  await act(async () => act11y(wanted, "status"));
  expect(await screen.findByText(GAME_UNDO_MESSAGES.removed)).toBeOnTheScreen();
  await actionsOf(/^The Witcher 3, 1999, IGDB community rating 8\.2$/, [
    { name: "status", label: "Want to play" },
  ]);

  await user.press(screen.getByRole("button", { name: "Undo" }));
  expect(
    mockApi.callsTo("POST", "/api/v1/me/games/1942/restore")[0]?.body,
  ).toEqual({
    cleared: {
      kind: "game_removed",
      gameId: 1942,
      previous,
      removedAt: "2026-02-01T00:00:00+00:00",
    },
  });
  await actionsOf(/^The Witcher 3, /, [
    { name: "status", label: "Remove from your games" },
  ]);
});

test("on Android a long press opens Material's menu with the enabled actions", async () => {
  jest.replaceProperty(Platform, "OS", "android");
  mockApi.on("GET", MOVIES_PATH, () => ({
    "movie:603": { planned: false, watchedAt: null, rating: null },
    "movie:604": { planned: false, watchedAt: null, rating: null },
  }));
  await openGrid("movie", [
    { ...MOVIES[0], releaseDate: "2099-01-01" } as V1CatalogItem,
    MOVIES[1] as V1CatalogItem,
  ]);

  expect(screen.queryAllByRole("menuitem")).toEqual([]);
  await fireEvent(
    await readyCard(/^The Matrix, 1999, TMDB rating 8\.2$/),
    "longPress",
  );
  const items = screen.getAllByRole("menuitem");
  const enabled = items.filter(
    (item) => !item.props.accessibilityState.disabled,
  );
  expect(
    enabled.map((item) => within(item).getByText(/./).props.children),
  ).toEqual(["Plan"]);
  jest.restoreAllMocks();
});

test("signed out, cards read nothing and carry no actions", async () => {
  mockSession = null;
  await openGrid("movie", MOVIES);

  const matrix = await card(/^The Matrix, 1999, TMDB rating 8\.2$/);
  expect(matrix.props.accessibilityActions).toEqual([]);
  await waitFor(() => expect(mockApi.calls).toEqual([]));
});

test("a failed state read leaves the plain catalog cards", async () => {
  mockApi.on("GET", MOVIES_PATH, () => {
    throw new ApiError(500, "internal", "Something went wrong.");
  });
  await openGrid("movie", MOVIES);

  await waitFor(() =>
    expect(mockApi.callsTo("GET", MOVIES_PATH)).toHaveLength(1),
  );
  const matrix = await card(/^The Matrix, 1999, TMDB rating 8\.2$/);
  expect(matrix.props.accessibilityActions).toEqual([]);
});

/** covers: prompts/mobile-card-parity.md, decision 9 */
test("signed in, a card holds back its badge until its state arrives", async () => {
  let answer: (value: unknown) => void = () => {};
  mockApi.on(
    "GET",
    MOVIES_PATH,
    () =>
      new Promise((resolve) => {
        answer = resolve;
      }),
  );
  await openGrid("movie", MOVIES);

  expect(await card(/^The Matrix, 1999$/)).toBeTruthy();
  expect(screen.queryByText("8.2")).toBeNull();

  await act(async () =>
    answer({
      "movie:603": { planned: false, watchedAt: WATCHED_AT, rating: 9 },
      "movie:604": { planned: false, watchedAt: null, rating: null },
    }),
  );
  expect(await card(/^The Matrix, 1999, Your score 9$/)).toBeTruthy();
  expect(
    await card(/^The Matrix Reloaded, 1999, TMDB rating 8\.2$/),
  ).toBeTruthy();
});

/** covers: prompts/mobile-card-parity.md, follow-up (the library's buttons) */
test("a placed card carries its library button, which runs the menu's write", async () => {
  let planned = true;
  mockApi.on("GET", MOVIES_PATH, () => ({
    "movie:603": { planned, watchedAt: null, rating: null },
    "movie:604": { planned: false, watchedAt: WATCHED_AT, rating: 8 },
  }));
  mockApi.on("GET", "/api/v1/me/titles?ids=movie:603", () => ({
    "movie:603": { planned, watchedAt: null, rating: null },
  }));
  mockApi.on("PUT", "/api/v1/me/movies/603/watchlist", () => {
    planned = false;
    return { ok: true };
  });
  const user = userEvent.setup();
  await openGrid("movie", MOVIES);

  expect(
    await screen.findByRole("button", {
      name: "Unmark The Matrix Reloaded as watched",
    }),
  ).toBeOnTheScreen();
  await user.press(
    await screen.findByRole("button", {
      name: "Remove The Matrix from Watchlist",
    }),
  );
  expect(
    mockApi.callsTo("PUT", "/api/v1/me/movies/603/watchlist")[0]?.body,
  ).toEqual({ planned: false });
  await waitFor(() =>
    expect(
      screen.queryByRole("button", {
        name: "Remove The Matrix from Watchlist",
      }),
    ).toBeNull(),
  );
});

/** covers: prompts/mobile-card-parity.md, follow-up (the add buttons) */
test("a released title on no page carries an add button; an unreleased one none", async () => {
  mockApi.on("GET", MOVIES_PATH, () => ({
    "movie:603": { planned: false, watchedAt: null, rating: null },
    "movie:604": { planned: false, watchedAt: null, rating: null },
  }));
  mockApi.on("GET", "/api/v1/me/titles?ids=movie:603", () => ({
    "movie:603": { planned: true, watchedAt: null, rating: null },
  }));
  mockApi.on("PUT", "/api/v1/me/movies/603/watchlist", () => ({ ok: true }));
  const user = userEvent.setup();
  await openGrid("movie", [
    MOVIES[0] as V1CatalogItem,
    { ...MOVIES[1], releaseDate: "2099-01-01" } as V1CatalogItem,
  ]);

  await user.press(
    await screen.findByRole("button", { name: "Plan The Matrix" }),
  );
  expect(
    mockApi.callsTo("PUT", "/api/v1/me/movies/603/watchlist")[0]?.body,
  ).toEqual({ planned: true });
  expect(
    screen.queryByRole("button", { name: "Plan The Matrix Reloaded" }),
  ).toBeNull();
  expect(
    await screen.findByRole("button", {
      name: "Remove The Matrix from Watchlist",
    }),
  ).toBeOnTheScreen();
});

test("a tracked show the catalog could not place gets no Track button", async () => {
  mockApi.on("GET", "/api/v1/me/titles?ids=tv:1399,tv:1400", () => ({
    "tv:1399": {
      tracked: true,
      progress: null,
      seasonRatings: [],
      showRating: null,
      place: null,
    },
    "tv:1400": {
      tracked: false,
      progress: null,
      seasonRatings: [],
      showRating: null,
      place: null,
    },
  }));
  await openGrid("tv", [
    item(1399, "Game of Thrones"),
    item(1400, "House of the Dragon"),
  ]);

  expect(
    await screen.findByRole("button", { name: "Track House of the Dragon" }),
  ).toBeOnTheScreen();
  expect(
    screen.queryByRole("button", { name: "Track Game of Thrones" }),
  ).toBeNull();
});
