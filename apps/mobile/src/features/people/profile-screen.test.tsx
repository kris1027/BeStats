import type { V1PersonProfile } from "@bestats/core/api/v1/people";
import {
  PEOPLE_SEARCH_COPY,
  PROFILE_PAGE_COPY,
} from "@bestats/core/people/profile-page";
import { onlineManager, type QueryClient } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  screen,
  userEvent,
  waitFor,
  within,
} from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";

import { profileSummaryKey } from "@/features/account/account";
import {
  invalidateOwnProfileLibrary,
  peopleKeys,
  setOwnProfileVisibility,
} from "@/features/people/people";
import { ProfileScreen } from "@/features/people/profile-screen";
import { ApiError } from "@/lib/api";
import { refuseOutdated, UPDATE_LINE } from "@/test-utils/outdated-app";
import {
  ANNA,
  ANNA_BLOCKED,
  ANNA_ID,
  ANNA_MOVIE,
  ANNA_PRIVATE,
  annaLibraryPath,
  profileLibrary,
} from "@/test-utils/people-fixtures";
import {
  createApiMock,
  testQueryClient,
  titleWrapper,
} from "@/test-utils/title-harness";

/** covers: spec 0044, AC-5 and AC-7 to AC-13, AC-15, on the profile page. */
const mockApi = createApiMock();
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  apiRequest: (...args: [string, unknown, Record<string, unknown>]) =>
    mockApi.handle(...args),
}));
let mockSession: object | null = null;
jest.mock("@/lib/session", () => ({
  useSession: () => ({ session: mockSession, loading: false }),
}));

const PROFILE = "/api/v1/profiles/anna";
const UP_NEXT = annaLibraryPath("tv", "/up-next");
const WATCHED = annaLibraryPath("movie", "/watched");
const SUMMARY = "/api/v1/me/profile/summary";
const COUNTS = {
  followerCount: 12,
  followingCount: 8,
  moviesWatched: 120,
  episodesWatched: 2310,
  showsTracked: 41,
  gamesFinished: 9,
};
const FULL_LABEL =
  "anna, Public, 12 followers, 8 following, 120 movies watched, 2,310 episodes watched, 41 shows tracked, 9 games finished";
const CARD = "The Matrix, Their score 9";
const PRIVATE_LINE = "This profile is private";

let client: QueryClient;
const refuse = (status: number, code: "not_found" | "rate_limited") => () => {
  throw new ApiError(status, code, "shared copy that must not show");
};
const notFound = refuse(404, "not_found");
const answer = (profile: V1PersonProfile) =>
  mockApi.on("GET", PROFILE, () => profile);
const lookups = () => mockApi.callsTo("GET", PROFILE).length;

async function open(username = "anna") {
  await renderRouter(
    {
      "users/[username]": ProfileScreen,
      "movies/[id]": () => null,
      "sign-in": () => null,
      index: () => null,
    },
    { initialUrl: `/users/${username}`, wrapper: titleWrapper(client) },
  );
}

beforeEach(() => {
  client = testQueryClient();
  mockApi.reset();
  mockSession = { user: { email: "a@example.test" } };
  answer(ANNA);
  mockApi.on("GET", UP_NEXT, () => profileLibrary("tv", "/up-next"));
  mockApi.on("GET", annaLibraryPath("movie", "/watchlist"), () =>
    profileLibrary("movie", "/watchlist"),
  );
  mockApi.on("GET", WATCHED, () =>
    profileLibrary("movie", "/watched", [ANNA_MOVIE]),
  );
});

afterEach(() => act(() => onlineManager.setOnline(true)));

/** Pulls the page down, through the control its scroll view was given. */
async function pullToRefresh() {
  const [scroll] = screen.container.queryAll(
    (node) => node.props.refreshControl !== undefined,
  );
  await act(async () => scroll.props.refreshControl.props.onRefresh());
}

async function openWatchedMovies() {
  await open();
  await screen.findByText("Nothing here yet");
  await userEvent.press(screen.getByRole("tab", { name: "Movies" }));
  await userEvent.press(screen.getByRole("tab", { name: "Watched" }));
}

describe("the full view", () => {
  it("shows the counts as one element, then Library's own pages", async () => {
    await open();
    expect(await screen.findByLabelText(FULL_LABEL)).toBeOnTheScreen();
    expect(screen.getByText("2,310")).toBeOnTheScreen();
    expect(
      screen.getAllByRole("tab").map((tab) => tab.props.children),
    ).toHaveLength(6);
    for (const name of ["Shows", "Up next", "Upcoming", "Watched"]) {
      expect(screen.getByRole("tab", { name })).toBeOnTheScreen();
    }
    expect(await screen.findByText("Nothing here yet")).toBeOnTheScreen();
  });

  it("shows the owner's score on a card that opens the title", async () => {
    await openWatchedMovies();
    const card = await screen.findByLabelText(CARD);
    // The link itself sits inside the element a screen reader names.
    await userEvent.press(within(card).getAllByText("The Matrix")[0]);
    expect(screen).toHavePathname("/movies/603");
  });

  it("notes the ceiling without saying your", async () => {
    mockApi.on("GET", UP_NEXT, () =>
      profileLibrary("tv", "/up-next", [], { capped: true }),
    );
    await open();
    expect(
      await screen.findByText("Checked the 500 most recent shows"),
    ).toBeOnTheScreen();
  });

  it("shows a catalog failure with Retry, never an empty page", async () => {
    mockApi.on("GET", UP_NEXT, () => {
      throw new ApiError(502, "catalog_unavailable", "down");
    });
    await open();
    expect(
      await screen.findByText("Couldn't load this list"),
    ).toBeOnTheScreen();
    expect(screen.queryByText("Nothing here yet")).toBeNull();
    expect(screen.getByLabelText(FULL_LABEL)).toBeOnTheScreen();
    mockApi.on("GET", UP_NEXT, () => profileLibrary("tv", "/up-next"));
    await userEvent.press(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Nothing here yet")).toBeOnTheScreen();
    expect(lookups()).toBe(1);
  });
});

describe("titles the catalog failed on · AC-12", () => {
  it("never calls the page empty beside the note", async () => {
    mockApi.on("GET", UP_NEXT, () =>
      profileLibrary("tv", "/up-next", [], { failedCount: 2 }),
    );
    await open();
    expect(
      await screen.findByText("2 shows couldn't be loaded"),
    ).toBeOnTheScreen();
    expect(screen.queryByText("Nothing here yet")).toBeNull();
    expect(screen.getByRole("button", { name: "Retry" })).toBeOnTheScreen();
  });
});

describe("opened from an older search row", () => {
  // covers: spec 0044, Queries: opening the row costs no second lookup
  it("spends no lookup, however long the row waited for the tap", async () => {
    client.setQueryData(peopleKeys.profile("anna"), ANNA, {
      updatedAt: Date.now() - 10 * 60_000,
    });
    await open();
    expect(await screen.findByLabelText(FULL_LABEL)).toBeOnTheScreen();
    expect(await screen.findByText("Nothing here yet")).toBeOnTheScreen();
    expect(lookups()).toBe(0);
    await pullToRefresh();
    expect(lookups()).toBe(1);
  });
});

describe("moving around the full view", () => {
  it("says Your on your own profile", async () => {
    answer({ ...ANNA, access: "self" });
    mockApi.on("GET", SUMMARY, () => COUNTS);
    await openWatchedMovies();
    expect(
      await screen.findByLabelText("The Matrix, Your score 9"),
    ).toBeOnTheScreen();
  });

  it("follows your own writes without spending a lookup · AC-6", async () => {
    answer({ ...ANNA, access: "self" });
    mockApi.on("GET", SUMMARY, () => COUNTS);
    await openWatchedMovies();
    await screen.findByLabelText("The Matrix, Your score 9");
    mockApi.on("GET", SUMMARY, () => ({ ...COUNTS, moviesWatched: 121 }));
    mockApi.on("GET", WATCHED, () =>
      profileLibrary("movie", "/watched", [{ ...ANNA_MOVIE, rating: 4 }]),
    );
    // What `useTrackingWrite` does once a write settles.
    await act(async () => {
      await client.invalidateQueries({ queryKey: profileSummaryKey });
      await invalidateOwnProfileLibrary(client);
    });
    expect(
      await screen.findByLabelText("The Matrix, Your score 4"),
    ).toBeOnTheScreen();
    expect(await screen.findByText("121")).toBeOnTheScreen();
    expect(lookups()).toBe(1);
  });

  it("shows a new visibility at once, keeping the newer counts · AC-5", async () => {
    answer({ ...ANNA, access: "self" });
    mockApi.on("GET", SUMMARY, () => ({ ...COUNTS, moviesWatched: 121 }));
    await open();
    expect(await screen.findByText("121")).toBeOnTheScreen();
    // What `useSetVisibility` does once the server confirms.
    await act(async () => setOwnProfileVisibility(client, "private"));
    expect(await screen.findByText("Private")).toBeOnTheScreen();
    expect(screen.queryByText("Public")).toBeNull();
    expect(screen.getByText("121")).toBeOnTheScreen();
    expect(lookups()).toBe(1);
  });

  it("keeps the page when the type changes, under that type's name", async () => {
    mockApi.on("GET", annaLibraryPath("game", "/finished"), () =>
      profileLibrary("game", "/finished"),
    );
    await openWatchedMovies();
    await screen.findByLabelText(CARD);
    await userEvent.press(screen.getByRole("tab", { name: "Games" }));
    expect(screen.getByRole("tab", { name: "Finished" })).toBeSelected();
    expect(await screen.findByText("Nothing here yet")).toBeOnTheScreen();
    expect(screen.queryByLabelText(CARD)).toBeNull();
    expect(lookups()).toBe(1);
  });

  it("keeps the cards when the next page fails, and Retry reads it", async () => {
    const next = annaLibraryPath("movie", "/watched", 2);
    mockApi.on("GET", WATCHED, () =>
      profileLibrary("movie", "/watched", [ANNA_MOVIE], { nextPage: 2 }),
    );
    mockApi.on("GET", next, () => {
      throw new ApiError(502, "catalog_unavailable", "down");
    });
    await openWatchedMovies();
    await screen.findByLabelText(CARD);
    await fireEvent(
      screen.getByLabelText("Watched", { exact: true }),
      "endReached",
    );
    expect(
      await screen.findByText("This list didn't load. Try again in a moment."),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText(CARD)).toBeOnTheScreen();

    mockApi.on("GET", next, () =>
      profileLibrary(
        "movie",
        "/watched",
        [{ ...ANNA_MOVIE, id: 604, path: "/movies/604", rating: 4 }],
        { page: 2 },
      ),
    );
    await userEvent.press(screen.getByRole("button", { name: "Retry" }));
    expect(
      await screen.findByLabelText("The Matrix, Their score 4"),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText(CARD)).toBeOnTheScreen();
  });
});

describe("an app too old for the API · spec 0048, AC-8", () => {
  it("asks for an update in place of the profile", async () => {
    mockApi.on("GET", PROFILE, refuseOutdated);
    await open();
    expect(await screen.findByText(UPDATE_LINE)).toBeOnTheScreen();
    expect(screen.queryByText(PEOPLE_SEARCH_COPY.failedTitle)).toBeNull();
    expect(screen.queryByText(PEOPLE_SEARCH_COPY.failedDescription)).toBeNull();
    expect(screen.getByRole("button", { name: "Retry" })).toBeOnTheScreen();
  });

  it("asks for an update in place of the library", async () => {
    mockApi.on("GET", UP_NEXT, refuseOutdated);
    await open();
    expect(await screen.findByText(UPDATE_LINE)).toBeOnTheScreen();
    expect(screen.queryByText(PROFILE_PAGE_COPY.listFailedTitle)).toBeNull();
    expect(screen.queryByText(PROFILE_PAGE_COPY.listFailed)).toBeNull();
  });

  it("asks for an update under cards whose next page failed", async () => {
    mockApi.on("GET", WATCHED, () =>
      profileLibrary("movie", "/watched", [ANNA_MOVIE], { nextPage: 2 }),
    );
    mockApi.on("GET", annaLibraryPath("movie", "/watched", 2), refuseOutdated);
    await openWatchedMovies();
    await screen.findByLabelText(CARD);
    await fireEvent(
      screen.getByLabelText("Watched", { exact: true }),
      "endReached",
    );
    expect(await screen.findByText(UPDATE_LINE)).toBeOnTheScreen();
    expect(screen.queryByText(PROFILE_PAGE_COPY.listFailed)).toBeNull();
  });
});

describe("waiting and offline · AC-12", () => {
  it("shows a skeleton for the profile, then for its library", async () => {
    let showProfile: (profile: V1PersonProfile) => void = () => {};
    mockApi.on(
      "GET",
      PROFILE,
      () =>
        new Promise((resolve) => {
          showProfile = resolve;
        }),
    );
    mockApi.on("GET", UP_NEXT, () => new Promise(() => {}));
    await open();
    expect(screen.getByLabelText("Loading profile")).toBeOnTheScreen();
    await act(async () => showProfile(ANNA));
    expect(await screen.findByLabelText("Loading Up next")).toBeOnTheScreen();
    expect(screen.queryByText("Nothing here yet")).toBeNull();
  });

  it("shows an error, not an endless skeleton, when opened offline", async () => {
    await act(() => onlineManager.setOnline(false));
    await open();
    expect(
      await screen.findByText("Couldn't load this profile"),
    ).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Retry" })).toBeOnTheScreen();
    expect(mockApi.calls).toEqual([]);
  });

  it("fails a library page opened offline, and loads it once back", async () => {
    await open();
    await screen.findByText("Nothing here yet");
    await act(() => onlineManager.setOnline(false));
    await userEvent.press(screen.getByRole("tab", { name: "Movies" }));
    expect(
      await screen.findByText(PROFILE_PAGE_COPY.listFailedTitle),
    ).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Retry" })).toBeOnTheScreen();
    expect(screen.queryByLabelText("Loading Watchlist")).toBeNull();
    await act(() => onlineManager.setOnline(true));
    expect(await screen.findByText("Nothing here yet")).toBeOnTheScreen();
  });

  it("spends no lookup by itself when the connection comes back", async () => {
    await open();
    await screen.findByText("Nothing here yet");
    await act(() => onlineManager.setOnline(false));
    await act(() => onlineManager.setOnline(true));
    expect(lookups()).toBe(1);
  });
});

describe("the closed views", () => {
  it("shows a private profile's name and follows alone", async () => {
    answer(ANNA_PRIVATE);
    await open();
    expect(await screen.findByText(PRIVATE_LINE)).toBeOnTheScreen();
    expect(
      screen.getByLabelText("anna, Private, 12 followers, 8 following"),
    ).toBeOnTheScreen();
    expect(screen.queryByText("Request sent")).toBeNull();
    expect(screen.queryByText("Movies")).toBeNull();
    expect(mockApi.calls).toHaveLength(1);
  });

  it("says when your request is waiting", async () => {
    answer({ ...ANNA_PRIVATE, myFollow: "requested" });
    await open();
    expect(await screen.findByText("Request sent")).toBeOnTheScreen();
  });

  it("shows only the name of someone you blocked", async () => {
    answer(ANNA_BLOCKED);
    await open();
    expect(
      await screen.findByText("You blocked this person"),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText("anna")).toBeOnTheScreen();
    expect(screen.queryByText("Followers")).toBeNull();
    expect(screen.queryByText("Private")).toBeNull();
  });

  it("reads not found, with no request for an impossible name", async () => {
    mockApi.on("GET", PROFILE, notFound);
    await open();
    expect(
      await screen.findByText("No one with that username"),
    ).toBeOnTheScreen();
    await screen.unmount();
    mockApi.calls.length = 0;
    await open("a");
    expect(screen.getByText("No one with that username")).toBeOnTheScreen();
    expect(mockApi.calls).toEqual([]);
  });

  it("asks nothing signed out", async () => {
    mockSession = null;
    await open();
    expect(screen.getByText("Sign in to find people")).toBeOnTheScreen();
    expect(mockApi.calls).toEqual([]);
  });
});

describe("a refused refresh", () => {
  it("replaces the page at the cap, and Retry asks again", async () => {
    await open();
    await screen.findByLabelText(FULL_LABEL);
    mockApi.on("GET", PROFILE, refuse(429, "rate_limited"));
    await act(() =>
      client.refetchQueries({ queryKey: peopleKeys.profile("anna") }),
    );
    expect(
      await screen.findByText("Too many lookups. Try again in a while."),
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText(FULL_LABEL)).toBeNull();
    expect(screen.queryByText("shared copy that must not show")).toBeNull();
    answer(ANNA);
    await userEvent.press(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByLabelText(FULL_LABEL)).toBeOnTheScreen();
  });
});

describe("pull to refresh", () => {
  it("looks the person up again and reads the open page again", async () => {
    await open();
    await screen.findByText("Nothing here yet");
    answer({ ...ANNA, moviesWatched: 121 });
    await pullToRefresh();
    expect(await screen.findByText("121")).toBeOnTheScreen();
    expect(lookups()).toBe(2);
    expect(mockApi.callsTo("GET", UP_NEXT)).toHaveLength(2);
  });

  it("closes the page of someone gone private, without asking for it", async () => {
    await openWatchedMovies();
    await screen.findByLabelText(CARD);
    answer(ANNA_PRIVATE);
    await pullToRefresh();
    expect(await screen.findByText(PRIVATE_LINE)).toBeOnTheScreen();
    expect(screen.queryByLabelText(CARD)).toBeNull();
    expect(mockApi.callsTo("GET", WATCHED)).toHaveLength(1);
    await waitFor(() =>
      expect(
        client.getQueriesData({ queryKey: peopleKeys.library(ANNA_ID) }),
      ).toEqual([]),
    );
  });

  it("opens a private profile once its owner lets you in", async () => {
    answer(ANNA_PRIVATE);
    await open();
    await screen.findByText(PRIVATE_LINE);
    answer({ ...ANNA, visibility: "private", myFollow: "following" });
    await pullToRefresh();
    expect(await screen.findByText("Nothing here yet")).toBeOnTheScreen();
    expect(screen.queryByText(PRIVATE_LINE)).toBeNull();
  });

  // covers: spec 0044, AC-11 (a rename) and AC-13
  it("reads not found once the name is gone, and drops the pages", async () => {
    await openWatchedMovies();
    await screen.findByLabelText(CARD);
    mockApi.on("GET", PROFILE, notFound);
    await pullToRefresh();
    expect(
      await screen.findByText("No one with that username"),
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText(CARD)).toBeNull();
    await waitFor(() =>
      expect(
        client.getQueriesData({ queryKey: peopleKeys.library(ANNA_ID) }),
      ).toEqual([]),
    );
  });
});

describe("access lost · AC-13", () => {
  const cached = () =>
    client.getQueriesData({ queryKey: peopleKeys.library(ANNA_ID) });

  it("drops every page and shows the view a fresh lookup names", async () => {
    await openWatchedMovies();
    await screen.findByLabelText(CARD);
    answer(ANNA_PRIVATE);
    mockApi.on("GET", annaLibraryPath("movie", "/coming-soon"), notFound);
    await userEvent.press(screen.getByRole("tab", { name: "Coming soon" }));
    expect(await screen.findByText(PRIVATE_LINE)).toBeOnTheScreen();
    expect(screen.queryByLabelText(CARD)).toBeNull();
    expect(lookups()).toBe(2);
    await waitFor(() => expect(cached()).toEqual([]));
  });

  it("notices it on the next page of a long list", async () => {
    mockApi.on("GET", WATCHED, () =>
      profileLibrary("movie", "/watched", [ANNA_MOVIE], { nextPage: 2 }),
    );
    mockApi.on("GET", annaLibraryPath("movie", "/watched", 2), notFound);
    await openWatchedMovies();
    await screen.findByLabelText(CARD);
    answer(ANNA_PRIVATE);
    await fireEvent(
      screen.getByLabelText("Watched", { exact: true }),
      "endReached",
    );
    expect(await screen.findByText(PRIVATE_LINE)).toBeOnTheScreen();
    expect(screen.queryByLabelText(CARD)).toBeNull();
  });

  it("looks up once by itself when the two answers disagree", async () => {
    mockApi.on("GET", UP_NEXT, notFound);
    await open();
    expect(
      await screen.findByText("Couldn't load this list"),
    ).toBeOnTheScreen();
    expect(screen.queryByText("Nothing here yet")).toBeNull();
    expect(lookups()).toBe(2);
    await userEvent.press(screen.getByRole("button", { name: "Retry" }));
    expect(
      await screen.findByText("Couldn't load this list"),
    ).toBeOnTheScreen();
    expect(lookups()).toBe(3);
  });
});
