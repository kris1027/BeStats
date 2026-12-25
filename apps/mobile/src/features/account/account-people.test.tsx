import type { V1PeoplePage } from "@bestats/core/api/v1/people";
import type { V1Profile } from "@bestats/core/api/v1/profile";
import { VISIBILITY_COPY } from "@bestats/core/auth/messages";
import { focusManager, type QueryClient } from "@tanstack/react-query";
import {
  act,
  render,
  screen,
  userEvent,
  waitFor,
} from "@testing-library/react-native";
import { router } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { AppState, type AppStateStatus } from "react-native";
import TabsLayout from "@/app/(tabs)/_layout";
import { AccountScreen } from "@/features/account/account-screen";
import { followKeys } from "@/features/people/people";
import { ApiError } from "@/lib/api";
import {
  createApiMock,
  testQueryClient,
  titleWrapper,
} from "@/test-utils/title-harness";

/**
 * covers: spec 0047, AC-10; spec 0046, AC-8 (Account's rows), AC-14 and AC-15 (the badge and the
 * row read one answer, refreshed only when it is old), AC-16 (going public).
 */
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
// The tab bar is native, so its badge stands in as text while it shows.
jest.mock("expo-router/native-tabs", () => {
  const { Text } = jest.requireActual("react-native");
  const Slot = ({ children }: { children?: unknown }) => children ?? null;
  const Trigger = Object.assign(Slot, {
    Icon: () => null,
    Label: () => null,
    Badge: ({ hidden, children }: { hidden?: boolean; children?: string }) =>
      hidden ? null : <Text testID="badge">{children}</Text>,
  });
  return { NativeTabs: Object.assign(Slot, { Trigger }) };
});

const REQUESTS = "/api/v1/me/follow-requests?page=1";
const PROFILE = "/api/v1/me/profile";
const SUMMARY = "/api/v1/me/profile/summary";
const VISIBILITY = "/api/v1/me/profile/visibility";
const NAMED: V1Profile = {
  username: "tester_one",
  usernameChangeableAt: null,
  visibility: "private",
  visibilityChosen: true,
  visibilityPromptDismissed: false,
};
const waiting = (total: number) =>
  mockApi.on(
    "GET",
    REQUESTS,
    (): V1PeoplePage => ({
      people: [],
      total,
      page: 1,
      pageSize: 50,
      nextPage: null,
    }),
  );
const reads = (path = REQUESTS) => mockApi.callsTo("GET", path).length;

let client: QueryClient;
let onAppState: (state: AppStateStatus) => void;

const openTabs = () =>
  render(<TabsLayout />, { wrapper: titleWrapper(client) });
const openAccount = () =>
  renderRouter(
    {
      account: () => <AccountScreen />,
      "account/follow-requests": () => null,
      "account/followers": () => null,
      "account/following": () => null,
      "account/blocked": () => null,
      "users/[username]": () => null,
    },
    { initialUrl: "/account", wrapper: titleWrapper(client) },
  );
/** Makes the cached answer older than the app's 60 seconds. */
const age = () =>
  act(async () => {
    const key = followKeys.list("follow-requests");
    client.setQueryData(key, client.getQueryData(key), {
      updatedAt: Date.now() - 61_000,
    });
  });

beforeEach(() => {
  client = testQueryClient();
  client.setDefaultOptions({ queries: { retry: false, staleTime: 60_000 } });
  mockApi.reset();
  mockSession = { user: { id: "user-a", email: "a@example.test" } };
  mockApi.on("GET", PROFILE, () => NAMED);
  mockApi.on("GET", SUMMARY, () => ({
    followerCount: 1,
    followingCount: 2,
    moviesWatched: 3,
    episodesWatched: 4,
    showsTracked: 5,
    gamesFinished: 6,
  }));
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, listener) => {
    onAppState = listener;
    return { remove: () => {} } as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(() => {
  jest.restoreAllMocks();
  client.clear();
  focusManager.setFocused(undefined);
});

describe("the Account tab's badge · AC-14", () => {
  it.each([
    [1, "1"],
    [99, "99"],
    [100, "99+"],
  ])("shows %i waiting as %s", async (total, text) => {
    waiting(total);
    await openTabs();
    expect(await screen.findByTestId("badge")).toHaveTextContent(text);
  });

  it("shows nothing at zero, before an answer or after a failed read", async () => {
    waiting(0);
    await openTabs();
    expect(screen.queryByTestId("badge")).toBeNull();
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(screen.queryByTestId("badge")).toBeNull();
    await screen.unmount();
    client.clear();
    mockApi.on("GET", REQUESTS, () => {
      throw new ApiError(500, "internal", "It broke.");
    });
    await openTabs();
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(screen.queryByTestId("badge")).toBeNull();
  });

  it("asks nothing signed out", async () => {
    mockSession = null;
    await openTabs();
    expect(screen.queryByTestId("badge")).toBeNull();
    expect(mockApi.calls).toEqual([]);
  });

  it("reads again on return to the front, only when old · AC-15", async () => {
    waiting(2);
    await openTabs();
    await screen.findByTestId("badge");
    await act(async () => onAppState("active"));
    expect(reads()).toBe(1);
    await age();
    waiting(3);
    await act(async () => onAppState("background"));
    expect(reads()).toBe(1);
    await act(async () => onAppState("active"));
    await waitFor(() =>
      expect(screen.getByTestId("badge")).toHaveTextContent("3"),
    );
    expect(reads()).toBe(2);
  });

  it("reads again when no timer ran in the background, as on Android · AC-15", async () => {
    waiting(2);
    await openTabs();
    await screen.findByTestId("badge");
    waiting(3);
    await act(async () => onAppState("background"));
    // Only the clock moves: Android pauses timers, so nothing marked it stale.
    const returned = Date.now() + 61_000;
    jest.spyOn(Date, "now").mockImplementation(() => returned);
    await act(async () => onAppState("active"));
    await waitFor(() =>
      expect(screen.getByTestId("badge")).toHaveTextContent("3"),
    );
    expect(reads()).toBe(2);
  });
});

describe("Account's people rows · AC-8", () => {
  it("says how many wait, and opens each list", async () => {
    waiting(3);
    await openAccount();
    await userEvent.press(
      await screen.findByRole("button", { name: "Follow requests, 3 waiting" }),
    );
    expect(screen).toHavePathname("/account/follow-requests");
  });

  it.each([
    ["Followers", "/account/followers"],
    ["Following", "/account/following"],
    ["Blocked", "/account/blocked"],
  ])("opens %s, with no number on requests at zero", async (name, path) => {
    waiting(0);
    await openAccount();
    expect(
      await screen.findByRole("button", { name: "Follow requests" }),
    ).toBeOnTheScreen();
    await userEvent.press(screen.getByRole("button", { name }));
    expect(screen).toHavePathname(path);
  });

  it("reads again when Account opens, only when old · AC-15", async () => {
    waiting(2);
    await openAccount();
    await screen.findByRole("button", { name: "Follow requests, 2 waiting" });
    const visit = async () => {
      await act(async () => router.push("/account/followers"));
      await act(async () => router.back());
    };
    await visit();
    expect(reads()).toBe(1);
    await act(async () => router.push("/account/followers"));
    await age();
    waiting(1234);
    await act(async () => router.back());
    expect(
      await screen.findByRole("button", {
        name: "Follow requests, 1234 waiting",
      }),
    ).toBeOnTheScreen();
    expect(reads()).toBe(2);
  });

  it("are Blocked alone without a username", async () => {
    waiting(0);
    mockApi.on("GET", PROFILE, () => ({
      ...NAMED,
      username: null,
      visibilityChosen: false,
    }));
    await openAccount();
    await waitFor(() => expect(client.isFetching()).toBe(0));
    const blocked = await screen.findByRole("button", { name: "Blocked" });
    for (const name of ["Follow requests", "Followers", "Following"]) {
      expect(screen.queryByRole("button", { name })).toBeNull();
    }
    await userEvent.press(blocked);
    expect(screen).toHavePathname("/account/blocked");
  });
});

describe("the rows on Android · AC-20", () => {
  it("says the count once, not beside the label's own words", async () => {
    const { Rows } = jest.requireActual<
      typeof import("@/features/account/native/grouped-rows.android")
    >("@/features/account/native/grouped-rows.android");
    await render(
      <Rows
        rows={[
          {
            label: "Follow requests",
            value: "3",
            spoken: "Follow requests, 3 waiting",
            onPress: () => {},
          },
        ]}
      />,
    );
    // A description on the row itself is read as well as its texts.
    expect(
      screen.getByLabelText("Follow requests, 3 waiting", { exact: true }),
    ).toHaveTextContent("Follow requests");
    expect(screen.getByText("3  ›")).toHaveProp("accessibilityLabel", "›");
  });
});

describe("going public · AC-16", () => {
  it("reloads the requests and the counts", async () => {
    let profile = NAMED;
    waiting(2);
    mockApi.on("GET", PROFILE, () => profile);
    mockApi.on("PUT", VISIBILITY, () => {
      profile = { ...NAMED, visibility: "public" };
      waiting(0);
      return { ok: true, visibility: "public" };
    });
    await openAccount();
    await screen.findByRole("button", { name: "Follow requests, 2 waiting" });
    const before = reads(SUMMARY);
    await userEvent.press(screen.getByRole("tab", { name: "Public" }));
    expect(
      await screen.findByRole("button", { name: "Follow requests" }),
    ).toBeOnTheScreen();
    expect(reads(SUMMARY)).toBeGreaterThan(before);
    expect(screen.queryByText(VISIBILITY_COPY.saving)).toBeNull();
  });
});
