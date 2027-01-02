import { catalogList } from "@bestats/core/catalog/lists";
import { TMDB_APP_ATTRIBUTION } from "@bestats/core/legal/attribution";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  screen,
  userEvent,
  waitFor,
  within,
} from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { Profiler, type PropsWithChildren } from "react";
import { Platform } from "react-native";
import { CatalogListScreen } from "@/features/catalog/catalog-list-screen";
import { HomeScreen } from "@/features/catalog/home-screen";
import { MediaTypeProvider } from "@/features/catalog/media-type";
import { SearchScreen } from "@/features/search/search-screen";
import { ApiError } from "@/lib/api";
import { outdated, UPDATE_LINE } from "@/test-utils/outdated-app";
import { ToastProvider } from "@/ui/toast";

/**
 * covers: prompts/mobile-app-shell-catalog.md at v0.0.105 decisions 4, 6 and 7: Home's
 * sections come from core's slots and one failed list stays in its section;
 * a list ends quietly at a 404; Search sends core's params and the media
 * switch moves Home and Search together; the catalog notice stays on About;
 * prompts/mobile-look-card-actions.md at v0.0.105 R1 and R6: signed in, Home's rows show
 * each card's own state from one `/me/titles` read per row
 */
// The catalog screens are public: signed out by default, so no card reads
// its state; the signed in test sets a session and answers `/me/titles`.
let mockSession: object | null = null;
jest.mock("@/lib/session", () => ({
  useSession: () => ({ session: mockSession }),
}));

const mockApiRequest = jest.fn();
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  apiRequest: (...args: unknown[]) => mockApiRequest(...args),
}));

const mockFetchList = jest.fn();
const mockFetchSearch = jest.fn();
jest.mock("@/features/catalog/catalog", () => ({
  ...jest.requireActual("@/features/catalog/catalog"),
  fetchList: (...args: unknown[]) => mockFetchList(...args),
  fetchSearch: (...args: unknown[]) => mockFetchSearch(...args),
  fetchGenres: () => Promise.resolve({ type: "tv", genres: [] }),
  fetchPlatforms: () =>
    Promise.resolve({
      platforms: [
        { id: 6, name: "PC (Microsoft Windows)" },
        { id: 130, name: "Nintendo Switch" },
      ],
    }),
}));

function item(id: number, title: string) {
  return {
    id,
    title,
    year: 2024,
    releaseDate: "2024-01-01",
    posterUrl: null,
    communityRating: 7.5,
  };
}

function listPage(
  type: string,
  list: string,
  pageNumber: number,
  nextPage: number | null,
) {
  return {
    type,
    list,
    page: pageNumber,
    pageSize: 24,
    results: [item(pageNumber * 100 + 1, `${list} title ${pageNumber}`)],
    total: 48,
    totalIsExact: true,
    nextPage,
  };
}

let client: QueryClient;
function wrapper({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MediaTypeProvider>{children}</MediaTypeProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  jest.resetAllMocks();
  mockSession = null;
  mockApiRequest.mockImplementation((path: string) =>
    Promise.reject(new Error(`Unexpected ${path}`)),
  );
  mockFetchList.mockImplementation((type: string, list: string) =>
    Promise.resolve(listPage(type, list, 1, null)),
  );
  mockFetchSearch.mockImplementation((params: { type: string }) =>
    Promise.resolve({
      type: params.type,
      mode: "browse",
      page: 1,
      pageSize: 24,
      results: [item(7, "Found title")],
      total: 100,
      totalIsExact: true,
      nextPage: null,
      scanned: null,
    }),
  );
});

test("Home shows every landing section of Shows, with the TMDB notice", async () => {
  await renderRouter({ index: HomeScreen }, { initialUrl: "/", wrapper });
  for (const heading of [
    "Trending this week",
    "Popular",
    "On the air",
    "Top rated",
  ]) {
    expect(
      await screen.findByRole("header", { name: heading }),
    ).toBeOnTheScreen();
  }
  expect(screen.getByText("On TV today")).toBeOnTheScreen();
  // The catalog notice lives on About alone.
  expect(screen.queryByText(TMDB_APP_ATTRIBUTION)).toBeNull();
  expect(mockFetchList).toHaveBeenCalledWith("tv", "airing-today", 1);
});

test("signed in, Home's rows show each card's own state from one read per row", async () => {
  mockSession = { user: { email: "a@example.test" } };
  mockApiRequest.mockImplementation((path: string) =>
    path === "/api/v1/me/titles?ids=tv:101"
      ? Promise.resolve({
          "tv:101": {
            tracked: true,
            progress: null,
            seasonRatings: [],
            showRating: 8,
            place: { page: "watched", label: "finished" },
          },
        })
      : Promise.reject(new Error(`Unexpected ${path}`)),
  );
  await renderRouter({ index: HomeScreen }, { initialUrl: "/", wrapper });

  const tracked = await screen.findAllByRole("link", {
    name: /^popular title 1, 2024, Your show rating 8\.0$/,
  });
  expect(tracked).toHaveLength(1);
  const reads = mockApiRequest.mock.calls.map(([path]) => path);
  expect(reads.every((path) => path === "/api/v1/me/titles?ids=tv:101")).toBe(
    true,
  );
  // One read per row, never one per card: each row here holds one card.
  const rows = mockFetchList.mock.calls.length;
  expect(reads.length).toBeLessThanOrEqual(rows);
});

test("one failed Home list offers Try again in its section only", async () => {
  mockFetchList.mockImplementation((type: string, list: string) =>
    list === "popular"
      ? Promise.reject(new ApiError(502, "catalog_unavailable", "TMDB down"))
      : Promise.resolve(listPage(type, list, 1, null)),
  );
  await renderRouter({ index: HomeScreen }, { initialUrl: "/", wrapper });
  expect(await screen.findByText("Couldn't load Popular")).toBeOnTheScreen();
  expect(screen.getAllByRole("button", { name: "Try again" })).toHaveLength(1);
  expect(
    await screen.findByRole("link", {
      name: "trending title 1, 2024, TMDB rating 7.5",
    }),
  ).toBeOnTheScreen();
});

test("a list loads its next page and stops quietly at a 404", async () => {
  mockFetchList.mockImplementation(
    (type: string, list: string, pageNumber: number) =>
      pageNumber === 1
        ? Promise.resolve(listPage(type, list, 1, 2))
        : Promise.reject(new ApiError(404, "not_found", "Not found")),
  );
  const popular = catalogList("movie", "popular");
  await renderRouter(
    { "movies/[id]": () => <CatalogListScreen list={popular} /> },
    { initialUrl: "/movies/popular", wrapper },
  );
  expect(await screen.findByText(popular.note)).toBeOnTheScreen();
  expect(screen.queryByRole("alert")).toBeNull();
});

// covers: prompts/mobile-flashlist.md AC-2. The FlashList grid still asks for
// the next page at its end, and its footer offers Try again on a failure.
test("a list's failed next page keeps the grid and offers Try again", async () => {
  let fail = true;
  mockFetchList.mockImplementation(
    (type: string, list: string, pageNumber: number) => {
      if (pageNumber === 1) {
        return Promise.resolve(listPage(type, list, 1, 2));
      }
      return fail
        ? Promise.reject(new ApiError(502, "catalog_unavailable", "Down"))
        : Promise.resolve(listPage(type, list, 2, null));
    },
  );
  const user = userEvent.setup();
  const popular = catalogList("movie", "popular");
  await renderRouter(
    { "movies/[id]": () => <CatalogListScreen list={popular} /> },
    { initialUrl: "/movies/popular", wrapper },
  );
  await screen.findByRole("link", { name: /^popular title 1/ });
  await fireEvent(screen.getByLabelText(popular.heading), "endReached");

  const retry = await screen.findByRole("button", { name: "Try again" });
  expect(screen.getByText(/didn't respond/)).toBeOnTheScreen();
  expect(
    screen.getByRole("link", { name: /^popular title 1/ }),
  ).toBeOnTheScreen();

  fail = false;
  await user.press(retry);
  expect(
    await screen.findByRole("link", { name: /^popular title 2/ }),
  ).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
});

test("Search sends core's params and follows the media switch", async () => {
  const user = userEvent.setup();
  await renderRouter(
    { search: SearchScreen },
    { initialUrl: "/search", wrapper },
  );
  expect(await screen.findByText("Popular shows on TMDB")).toBeOnTheScreen();
  await user.press(screen.getByRole("tab", { name: "Games" }));
  expect(await screen.findByText("Popular games on IGDB")).toBeOnTheScreen();
  expect(mockFetchSearch).toHaveBeenLastCalledWith(
    expect.objectContaining({ type: "game", q: null, genreIds: [] }),
    1,
  );
});

// The stale type fix in prompts/mobile-look-verify-extras.md at v0.0.105's run (scope.md,
// "Search keeps the old type's results after a switch"): no committed frame
// may light the Games tab while the shows grid and caption are still drawn,
// since a tap in that frame opened a show from the Movies or Games tab.
test("Search never commits the old type's results under the new tab", async () => {
  const user = userEvent.setup();
  let staleFrames = 0;
  // The first commits happen inside render, before `screen` exists.
  let rendered = false;
  const onCommit = () => {
    if (!rendered) return;
    const games = screen.queryByRole("tab", { name: "Games" });
    if (
      games?.props.accessibilityState?.selected &&
      screen.queryByText("Popular shows on TMDB")
    ) {
      staleFrames += 1;
    }
  };
  await renderRouter(
    {
      search: () => (
        <Profiler id="search" onRender={onCommit}>
          <SearchScreen />
        </Profiler>
      ),
    },
    { initialUrl: "/search", wrapper },
  );
  rendered = true;
  expect(await screen.findByText("Popular shows on TMDB")).toBeOnTheScreen();
  await user.press(screen.getByRole("tab", { name: "Games" }));
  expect(await screen.findByText("Popular games on IGDB")).toBeOnTheScreen();
  expect(staleFrames).toBe(0);
});

test("Search offers Try again when the catalog fails", async () => {
  mockFetchSearch.mockRejectedValue(
    new ApiError(502, "catalog_unavailable", "TMDB down"),
  );
  await renderRouter(
    { search: SearchScreen },
    { initialUrl: "/search", wrapper },
  );
  expect(await screen.findByText("Couldn't reach TMDB")).toBeOnTheScreen();
  mockFetchSearch.mockResolvedValue({
    type: "tv",
    mode: "browse",
    page: 1,
    pageSize: 24,
    results: [item(7, "Found title")],
    total: 100,
    totalIsExact: true,
    nextPage: null,
    scanned: null,
  });
  await userEvent
    .setup()
    .press(screen.getByRole("button", { name: "Try again" }));
  await waitFor(() =>
    expect(screen.getByText("Popular shows on TMDB")).toBeOnTheScreen(),
  );
});

// prompts/mobile-native-controls-review-fixes.md at v0.0.105, decisions 7 and 8
test("the filters sheet reopens on Filters with an empty platform filter", async () => {
  const user = userEvent.setup();
  await renderRouter(
    { search: SearchScreen },
    { initialUrl: "/search", wrapper },
  );
  await user.press(await screen.findByRole("tab", { name: "Games" }));
  await user.press(await screen.findByRole("button", { name: "Filters" }));
  await user.press(await screen.findByRole("button", { name: "Any platform" }));
  await user.type(await screen.findByLabelText("Filter platforms"), "play");
  expect(
    screen.queryByRole("checkbox", { name: "Nintendo Switch" }),
  ).toBeNull();
  await user.press(screen.getByRole("button", { name: "Done" }));

  await user.press(screen.getByRole("button", { name: "Filters" }));
  await user.press(await screen.findByRole("button", { name: "Any platform" }));
  expect(
    await screen.findByRole("checkbox", { name: "Nintendo Switch" }),
  ).toBeOnTheScreen();

  await user.type(screen.getByLabelText("Filter platforms"), "play");
  await user.press(screen.getByRole("button", { name: "Back to filters" }));
  await user.press(screen.getByRole("button", { name: "Any platform" }));
  expect(
    await screen.findByRole("checkbox", { name: "Nintendo Switch" }),
  ).toBeOnTheScreen();
});

// prompts/mobile-look-search.md at v0.0.105, AC-3 and AC-5
test("a games search filters by platform, and other catalogs offer none", async () => {
  const user = userEvent.setup();
  await renderRouter(
    { search: SearchScreen },
    { initialUrl: "/search", wrapper },
  );
  await user.press(await screen.findByRole("button", { name: "Filters" }));
  expect(screen.queryByRole("button", { name: "Any platform" })).toBeNull();
  await user.press(screen.getByRole("button", { name: "Done" }));

  await user.press(screen.getByRole("tab", { name: "Games" }));
  await user.press(await screen.findByRole("button", { name: "Filters" }));
  await user.press(await screen.findByRole("button", { name: "Any platform" }));
  await user.press(
    await screen.findByRole("checkbox", { name: "Nintendo Switch" }),
  );
  await user.press(screen.getByRole("button", { name: "Back to filters" }));
  expect(
    screen.getByRole("button", { name: "Platforms (1)" }),
  ).toBeOnTheScreen();
  await user.press(screen.getByRole("button", { name: "Done" }));

  await waitFor(() =>
    expect(mockFetchSearch).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: "game", platformIds: [130] }),
      1,
    ),
  );
  expect(screen.getByRole("button", { name: "Filters (1)" })).toBeOnTheScreen();

  await user.press(screen.getByRole("button", { name: "Clear filters" }));
  await waitFor(() =>
    expect(mockFetchSearch).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: "game", platformIds: [] }),
      1,
    ),
  );
});

// docs/specs/0041-native-android-sheets/index.md, AC-5: Android's toolbar draws only
// icon buttons, so Filters is an icon with the count in a badge, which
// follows the filters and goes when Clear filters resets them
describe("on Android, the Filters button", () => {
  beforeEach(() => jest.replaceProperty(Platform, "OS", "android"));
  afterEach(() => jest.restoreAllMocks());

  /** Opens Games' filters and picks Nintendo Switch, back on the filters view. */
  async function pickSwitchInGamesFilters(
    user: ReturnType<typeof userEvent.setup>,
  ) {
    await renderRouter(
      { search: SearchScreen },
      { initialUrl: "/search", wrapper },
    );
    await user.press(screen.getByRole("tab", { name: "Games" }));
    await user.press(await screen.findByRole("button", { name: "Filters" }));
    await user.press(
      await screen.findByRole("button", { name: "Any platform" }),
    );
    await user.press(
      await screen.findByRole("checkbox", { name: "Nintendo Switch" }),
    );
    await user.press(screen.getByRole("button", { name: "Back to filters" }));
  }

  test("is an icon button that reads its count", async () => {
    const user = userEvent.setup();
    await pickSwitchInGamesFilters(user);
    await user.press(screen.getByRole("button", { name: "Done" }));

    expect(
      await screen.findByRole("button", { name: "Filters, 1" }),
    ).toBeOnTheScreen();
  });

  test("drops its badge when the sheet's Clear filters resets the search", async () => {
    const user = userEvent.setup();
    await pickSwitchInGamesFilters(user);
    // The results bar has its own Clear filters; take the one nearest the
    // sheet's Done, which only the sheet draws.
    let sheet = screen.getByRole("button", { name: "Done" }).parent;
    while (
      sheet &&
      !within(sheet).queryByRole("button", { name: "Clear filters" })
    ) {
      sheet = sheet.parent;
    }
    if (!sheet) throw new Error("the sheet draws its own Clear filters");
    await user.press(
      within(sheet).getByRole("button", { name: "Clear filters" }),
    );
    await user.press(screen.getByRole("button", { name: "Done" }));

    expect(
      await screen.findByRole("button", { name: "Filters" }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^Filters, / })).toBeNull();
  });
});

describe("an app too old for the API · spec 0048, AC-8", () => {
  const popular = catalogList("movie", "popular");
  const down = () => new ApiError(502, "catalog_unavailable", "TMDB down");
  const SILENT = "TMDB didn't respond. Try again in a moment.";
  const openList = () =>
    renderRouter(
      { "movies/[id]": () => <CatalogListScreen list={popular} /> },
      { initialUrl: "/movies/popular", wrapper },
    );
  const openSearch = () =>
    renderRouter({ search: SearchScreen }, { initialUrl: "/search", wrapper });

  it("asks for an update in each Home section", async () => {
    mockFetchList.mockRejectedValue(outdated());
    await renderRouter({ index: HomeScreen }, { initialUrl: "/", wrapper });
    await waitFor(() =>
      expect(screen.getAllByText(UPDATE_LINE).length).toBe(
        screen.getAllByRole("button", { name: "Try again" }).length,
      ),
    );
    expect(screen.queryByText(/Couldn't load/)).toBeNull();
  });

  it.each([
    ["a list's", openList, mockFetchList],
    ["Search's", openSearch, mockFetchSearch],
  ])("words %s failed first page by its cause", async (_, open, read) => {
    read.mockRejectedValue(outdated());
    await open();
    expect(await screen.findByText(UPDATE_LINE)).toBeOnTheScreen();
    expect(screen.queryByText("Couldn't reach TMDB")).toBeNull();
    expect(screen.queryByText(SILENT)).toBeNull();
    read.mockRejectedValue(down());
    await userEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Couldn't reach TMDB")).toBeOnTheScreen();
    expect(screen.getByText(SILENT)).toBeOnTheScreen();
    expect(screen.queryByText(UPDATE_LINE)).toBeNull();
  });

  it.each([
    ["the update", outdated, UPDATE_LINE],
    ["TMDB", down, SILENT],
  ])("names %s under a list whose next page failed", async (_, error, line) => {
    mockFetchList.mockImplementation(
      (type: string, list: string, page: number) =>
        page === 1
          ? Promise.resolve(listPage(type, list, 1, 2))
          : Promise.reject(error()),
    );
    await openList();
    await screen.findByRole("link", { name: /^popular title 1/ });
    await fireEvent(screen.getByLabelText(popular.heading), "endReached");
    expect(await screen.findByText(line)).toBeOnTheScreen();
  });

  it.each([
    ["the update", outdated, UPDATE_LINE],
    ["TMDB", down, SILENT],
  ])(
    "names %s under results whose next page failed",
    async (_, error, line) => {
      mockFetchSearch.mockImplementation(
        (params: { type: string }, page: number) =>
          page === 1
            ? Promise.resolve({
                type: params.type,
                mode: "browse",
                page: 1,
                pageSize: 24,
                results: [item(7, "Found title")],
                total: 100,
                totalIsExact: true,
                nextPage: 2,
                scanned: null,
              })
            : Promise.reject(error()),
      );
      await openSearch();
      await screen.findByRole("link", { name: /^Found title/ });
      await fireEvent(screen.getByLabelText("Search results"), "endReached");
      expect(await screen.findByText(line)).toBeOnTheScreen();
    },
  );

  it.each([
    ["the update", outdated, UPDATE_LINE, false],
    ["TMDB", down, "Couldn't refresh from TMDB", true],
  ])("names %s when results fail to refresh", async (_, error, line, old) => {
    await openSearch();
    await screen.findByRole("link", { name: /^Found title/ });
    mockFetchSearch.mockRejectedValue(error());
    await act(() => client.refetchQueries());
    expect(await screen.findByText(line)).toBeOnTheScreen();
    expect(
      screen.queryByText("These results may be out of date.") !== null,
    ).toBe(old);
  });
});
