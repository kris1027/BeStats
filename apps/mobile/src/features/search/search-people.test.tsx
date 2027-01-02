import { FILTER_DEBOUNCE_MS } from "@bestats/core/search/constants";
import { onlineManager, type QueryClient } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  screen,
  userEvent,
} from "@testing-library/react-native";
import { router, Stack } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import type { PropsWithChildren } from "react";
import { MediaTypeProvider } from "@/features/catalog/media-type";
import { ProfileScreen } from "@/features/people/profile-screen";
import { SearchScreen } from "@/features/search/search-screen";
import { ApiError } from "@/lib/api";
import { refuseOutdated, UPDATE_LINE } from "@/test-utils/outdated-app";
import {
  ANNA,
  ANNA_BLOCKED,
  ANNA_PRIVATE,
  annaLibraryPath,
  profileLibrary,
} from "@/test-utils/people-fixtures";
import {
  createApiMock,
  testQueryClient,
  titleWrapper,
} from "@/test-utils/title-harness";

/** covers: spec 0044, AC-1 to AC-4 and AC-15, on the Search tab. */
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
const mockFetchSearch = jest.fn();
jest.mock("@/features/catalog/catalog", () => ({
  ...jest.requireActual("@/features/catalog/catalog"),
  fetchSearch: (...args: unknown[]) => mockFetchSearch(...args),
  fetchGenres: () => Promise.resolve({ type: "tv", genres: [] }),
}));

const FIELD = "Find people by exact username";
const PROFILE = "/api/v1/profiles/anna";
let client: QueryClient;
let user: ReturnType<typeof userEvent.setup>;

function wrapper({ children }: PropsWithChildren) {
  const Titles = titleWrapper(client);
  return (
    <Titles>
      <MediaTypeProvider>{children}</MediaTypeProvider>
    </Titles>
  );
}

const segment = (name: string) => screen.getByRole("tab", { name });

async function openPeople() {
  await renderRouter(
    {
      // A stack, so Search stays mounted under the page it opened.
      _layout: () => <Stack />,
      search: SearchScreen,
      "users/[username]": ProfileScreen,
      "sign-in": () => null,
    },
    { initialUrl: "/search", wrapper },
  );
  await user.press(segment("People"));
}

async function typed(text: string, field = FIELD) {
  await act(async () => {
    fireEvent.changeText(screen.getByLabelText(field), text);
  });
  await act(async () => {
    await jest.advanceTimersByTimeAsync(FILTER_DEBOUNCE_MS);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  client = testQueryClient();
  client.setDefaultOptions({ queries: { retry: false, staleTime: 60_000 } });
  mockApi.reset();
  mockSession = { user: {} };
  mockFetchSearch.mockReset().mockResolvedValue({
    type: "tv",
    mode: "browse",
    page: 1,
    pageSize: 24,
    results: [],
    total: 0,
    totalIsExact: true,
    nextPage: null,
    scanned: null,
  });
});
afterEach(async () => {
  await act(() => onlineManager.setOnline(true));
  jest.useRealTimers();
});

it("adds People last, swaps the placeholder and hides Filters", async () => {
  await openPeople();
  expect(screen.getAllByRole("tab")).toHaveLength(4);
  expect(segment("People")).toBeSelected();
  expect(screen.getByLabelText(FIELD)).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Filters" })).toBeNull();
  expect(screen.getByText("Type someone's exact username.")).toBeOnTheScreen();
  await user.press(segment("Movies"));
  expect(segment("Movies")).toBeSelected();
  expect(screen.getByRole("button", { name: "Filters" })).toBeOnTheScreen();
});

it("never sends a typed name to the catalog, and keeps it for the titles", async () => {
  mockApi.on("GET", PROFILE, () => ANNA);
  await openPeople();
  mockFetchSearch.mockClear();
  await typed("anna");
  expect(await screen.findByLabelText("anna, Public")).toBeOnTheScreen();
  expect(screen.queryByText("Clear filters")).toBeNull();
  expect(mockFetchSearch).not.toHaveBeenCalled();
  await user.press(segment("Shows"));
  expect(mockFetchSearch).toHaveBeenCalledWith(
    expect.objectContaining({ type: "tv", q: "anna" }),
    1,
  );
});

it("opens the server's spelling with no second lookup, and comes back", async () => {
  mockApi.on("GET", "/api/v1/profiles/ANNA", () => ANNA);
  mockApi.on("GET", annaLibraryPath("tv", "/up-next"), () =>
    profileLibrary("tv", "/up-next"),
  );
  await openPeople();
  await typed("ANNA");
  await user.press(await screen.findByLabelText("anna, Public"));
  expect(screen).toHavePathname("/users/anna");
  expect(await screen.findByText("Nothing here yet")).toBeOnTheScreen();
  expect(
    mockApi.calls.filter(({ path }) => !path.includes("/library")),
  ).toHaveLength(1);
  await act(async () => router.back());
  expect(screen).toHavePathname("/search");
  expect(segment("People")).toBeSelected();
  expect(screen.getByLabelText(FIELD)).toHaveDisplayValue("ANNA");
});

it("says Private, and You on your own row", async () => {
  mockApi.on("GET", PROFILE, () => ANNA_PRIVATE);
  mockApi.on("GET", "/api/v1/profiles/kris", () => ({
    ...ANNA,
    username: "kris",
    access: "self",
  }));
  await openPeople();
  await typed("anna");
  expect(await screen.findByLabelText("anna, Private")).toBeOnTheScreen();
  await typed("kris");
  expect(await screen.findByLabelText("kris, Public, You")).toBeOnTheScreen();
});

it.each(["a", "two words", "admin", "zażółć"])(
  "reads %s as not found with no request",
  async (text) => {
    await openPeople();
    await typed(text);
    expect(screen.getByText("No one with that username")).toBeOnTheScreen();
    expect(mockApi.calls).toEqual([]);
  },
);

it.each([
  [404, "not_found", "No one with that username"],
  [429, "rate_limited", "Too many lookups. Try again in a while."],
] as const)(
  "reads a %i as its own line, asked once",
  async (status, code, line) => {
    mockApi.on("GET", PROFILE, () => {
      throw new ApiError(status, code, "shared copy that must not show");
    });
    await openPeople();
    await typed("anna");
    expect(await screen.findByText(line)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
    expect(screen.getByLabelText(FIELD)).toHaveDisplayValue("anna");
    expect(mockApi.calls).toHaveLength(1);
  },
);

it("offers Retry when the lookup failed", async () => {
  mockApi.on("GET", PROFILE, () => {
    throw new ApiError(500, "internal", "down");
  });
  await openPeople();
  await typed("anna");
  await screen.findByText("Couldn't load this profile");
  mockApi.on("GET", PROFILE, () => ANNA);
  await user.press(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByLabelText("anna, Public")).toBeOnTheScreen();
});

// covers: spec 0048, AC-8
it("asks for an update when the app is too old to look anyone up", async () => {
  mockApi.on("GET", PROFILE, refuseOutdated);
  await openPeople();
  await typed("anna");
  expect(await screen.findByText(UPDATE_LINE)).toBeOnTheScreen();
  expect(screen.queryByText("Couldn't load this profile")).toBeNull();
  expect(screen.getByRole("button", { name: "Retry" })).toBeOnTheScreen();
});

it("asks a signed out visitor to sign in, with no request", async () => {
  mockSession = null;
  await openPeople();
  await typed("anna");
  expect(screen.getByText("Sign in to find people")).toBeOnTheScreen();
  expect(mockApi.calls).toEqual([]);
  await user.press(screen.getByRole("button", { name: "Sign in" }));
  expect(screen).toHavePathname("/sign-in");
});

// Each lookup counts toward the hour's 300, so a half typed name costs none.
it("looks up only the name left when typing stops", async () => {
  mockApi.on("GET", PROFILE, () => ANNA);
  await openPeople();
  for (const text of ["an", "ann", "anna"]) {
    await act(async () => {
      fireEvent.changeText(screen.getByLabelText(FIELD), text);
    });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(FILTER_DEBOUNCE_MS - 1);
    });
  }
  expect(mockApi.calls).toEqual([]);
  await act(async () => {
    await jest.advanceTimersByTimeAsync(1);
  });
  expect(await screen.findByLabelText("anna, Public")).toBeOnTheScreen();
  expect(mockApi.calls.map(({ path }) => path)).toEqual([PROFILE]);
});

it("spends no second lookup on the same name in other letters", async () => {
  mockApi.on("GET", PROFILE, () => ANNA);
  await openPeople();
  await typed("anna");
  await screen.findByLabelText("anna, Public");
  await typed(" ANNA ");
  expect(screen.getByLabelText("anna, Public")).toBeOnTheScreen();
  expect(mockApi.calls).toHaveLength(1);
});

it("goes back to the prompt when the text is cleared", async () => {
  mockApi.on("GET", PROFILE, () => ANNA);
  await openPeople();
  await typed("anna");
  await screen.findByLabelText("anna, Public");
  await typed("   ");
  expect(screen.queryByLabelText("anna, Public")).toBeNull();
  expect(screen.getByText("Type someone's exact username.")).toBeOnTheScreen();
});

it("badges someone you blocked, and shows no visibility · spec 0047, AC-12", async () => {
  mockApi.on("GET", PROFILE, () => ANNA_BLOCKED);
  await openPeople();
  await typed("anna");
  expect(
    await screen.findByRole("button", { name: "anna, Blocked" }),
  ).toBeOnTheScreen();
  expect(screen.getByText("Blocked")).toBeOnTheScreen();
  expect(screen.queryByText("Public")).toBeNull();
  expect(screen.queryByText("Private")).toBeNull();
});

it("shows an error, not an endless skeleton, when offline", async () => {
  await openPeople();
  await act(() => onlineManager.setOnline(false));
  await typed("anna");
  expect(screen.getByText("Couldn't load this profile")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Retry" })).toBeOnTheScreen();
  expect(mockApi.calls).toEqual([]);
});
