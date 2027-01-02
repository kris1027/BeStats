import { ACCOUNT_COPY, VISIBILITY_COPY } from "@bestats/core/auth/messages";
import { PROFILE_CARD_COPY } from "@bestats/core/people/profile-card";
import { onlineManager, type QueryClient } from "@tanstack/react-query";
import {
  act,
  screen,
  userEvent,
  waitFor,
  within,
} from "@testing-library/react-native";
import { router } from "expo-router";
import { NativeTabs } from "expo-router/native-tabs";
import { renderRouter } from "expo-router/testing-library";

import { profileSummaryKey } from "@/features/account/account";
import { AccountScreen } from "@/features/account/account-screen";
import { ApiError } from "@/lib/api";
import { clearPrivateQueries } from "@/lib/query-client";
import { deferred } from "@/test-utils/deferred";
import { refuseOutdated, UPDATE_LINE } from "@/test-utils/outdated-app";
import {
  createApiMock,
  testQueryClient,
  titleWrapper,
} from "@/test-utils/title-harness";
import { NATIVE_COPY } from "@/ui/native/native-copy";
import { Text } from "@/ui/text";

/** covers: spec 0045, AC-1 and AC-3 to AC-9, on the Account screen. */
const mockApi = createApiMock();
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  apiRequest: (...args: [string, unknown, Record<string, unknown>]) =>
    mockApi.handle(...args),
}));
let mockSession: object | null = null;
jest.mock("@/lib/session", () => ({
  useSession: () => ({
    session: mockSession,
    loading: false,
    signOut: jest.fn(),
  }),
}));

const PROFILE = "/api/v1/me/profile";
const SUMMARY = "/api/v1/me/profile/summary";
const VISIBILITY = "/api/v1/me/profile/visibility";
const NAMED = {
  username: "kris",
  usernameChangeableAt: null,
  visibility: "public",
  visibilityChosen: true,
  visibilityPromptDismissed: false,
};
const COUNTS = {
  followerCount: 1,
  followingCount: 12_345,
  moviesWatched: 999,
  episodesWatched: 1234,
  showsTracked: 8,
  gamesFinished: 3,
};
const NONE = {
  followerCount: 0,
  followingCount: 0,
  moviesWatched: 0,
  episodesWatched: 0,
  showsTracked: 0,
  gamesFinished: 0,
};
const READY =
  "kris, Public, 1 follower, 12,345 following, 999 movies watched, 1,234 episodes watched, 8 shows tracked, 3 games finished";
const FAILED = `kris, Public, ${PROFILE_CARD_COPY.failed}`;

let client: QueryClient;
const summaryCalls = () => mockApi.callsTo("GET", SUMMARY).length;
const refuse = () => {
  throw new ApiError(500, "internal", "Something went wrong.");
};

async function open() {
  await renderRouter(
    { account: () => <AccountScreen /> },
    { initialUrl: "/account", wrapper: titleWrapper(client) },
  );
}

beforeEach(() => {
  client = testQueryClient();
  mockApi.reset();
  mockSession = { user: { email: "a@example.test" } };
  mockApi.on("GET", PROFILE, () => NAMED);
  mockApi.on("GET", SUMMARY, () => COUNTS);
});
afterEach(() => onlineManager.setOnline(true));

describe("the profile card", () => {
  it("shows the profile once, as one button", async () => {
    await open();
    const card = await screen.findByLabelText(READY);
    for (const text of [
      "kris",
      "a@example.test",
      "Public",
      "1",
      "12.3K",
      "999",
      "1,234",
      "Movies",
      "Episodes",
      "Shows",
      "Games",
    ]) {
      expect(within(card).getByText(text)).toBeOnTheScreen();
    }
    expect(screen.getAllByText("kris")).toHaveLength(1);
    expect(card.props.accessibilityRole).toBe("button");
    expect(card.props.accessibilityHint).toBe("Opens your profile");
    expect(screen.queryByText(PROFILE_CARD_COPY.empty)).toBeNull();
    expect(
      screen.getByRole("button", { name: NATIVE_COPY.signOut }),
    ).toBeOnTheScreen();
  });

  // covers: spec 0044, build plan step 6
  it("opens your own profile page", async () => {
    await renderRouter(
      { account: () => <AccountScreen />, "users/[username]": () => null },
      { initialUrl: "/account", wrapper: titleWrapper(client) },
    );
    await userEvent.press(await screen.findByLabelText(READY));
    expect(screen).toHavePathname("/users/kris");
  });

  it("shows the name and badge at once and a skeleton per count", async () => {
    const answer = deferred<object>();
    mockApi.on("GET", SUMMARY, () => answer.promise);
    await open();
    const card = await screen.findByLabelText(
      `kris, Public, ${PROFILE_CARD_COPY.loading}`,
    );
    expect(
      within(card).getAllByTestId("skeleton", { includeHiddenElements: true }),
    ).toHaveLength(6);
    expect(within(card).queryByText("0")).toBeNull();
    answer.settle(COUNTS);
    expect(await screen.findByLabelText(READY)).toBeOnTheScreen();
  });

  it("shows real zeros and a hint for a brand new account", async () => {
    mockApi.on("GET", PROFILE, () => ({
      ...NAMED,
      visibility: "private",
      visibilityChosen: false,
    }));
    mockApi.on("GET", SUMMARY, () => NONE);
    await open();
    expect(await screen.findByText(PROFILE_CARD_COPY.empty)).toBeOnTheScreen();
    expect(screen.getAllByText("0")).toHaveLength(6);
    expect(screen.getByText(PROFILE_CARD_COPY.notShared)).toBeOnTheScreen();
  });

  it.each([
    ["moviesWatched"],
    ["episodesWatched"],
    ["showsTracked"],
    ["gamesFinished"],
  ])("drops the hint once %s is not zero", async (key) => {
    mockApi.on("GET", SUMMARY, () => ({ ...NONE, [key]: 1 }));
    await open();
    expect(await screen.findAllByText("0")).toHaveLength(5);
    expect(screen.queryByText(PROFILE_CARD_COPY.empty)).toBeNull();
  });

  it("keeps the hint for someone followed who tracked nothing", async () => {
    mockApi.on("GET", SUMMARY, () => ({
      ...NONE,
      followerCount: 2,
      followingCount: 3,
    }));
    await open();
    expect(await screen.findByText(PROFILE_CARD_COPY.empty)).toBeOnTheScreen();
  });

  it("fails alone, with Retry beside it and no zero", async () => {
    mockApi.on("GET", SUMMARY, refuse);
    await open();
    const card = await screen.findByLabelText(FAILED);
    expect(within(card).queryByRole("button")).toBeNull();
    expect(screen.queryByText("0")).toBeNull();
    expect(screen.getByText("a@example.test")).toBeOnTheScreen();
    expect(screen.getByLabelText("Username")).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: NATIVE_COPY.signOut }),
    ).toBeEnabled();

    mockApi.on("GET", SUMMARY, () => COUNTS);
    await userEvent.press(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByLabelText(READY)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
  });

  it("shows the failure again when Retry is refused too", async () => {
    mockApi.on("GET", SUMMARY, refuse);
    await open();
    await screen.findByLabelText(FAILED);
    await userEvent.press(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(summaryCalls()).toBe(2));
    expect(await screen.findByLabelText(FAILED)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Retry" })).toBeEnabled();
    expect(screen.queryByText("0")).toBeNull();
  });

  // covers: spec 0048, AC-8: seen on the strip and heard in the sentence
  it("asks for an update when the app is too old for the counts", async () => {
    mockApi.on("GET", SUMMARY, refuseOutdated);
    await open();
    const card = await screen.findByLabelText(`kris, Public, ${UPDATE_LINE}`);
    expect(within(card).getByText(UPDATE_LINE)).toBeOnTheScreen();
    expect(screen.queryByText(PROFILE_CARD_COPY.failed)).toBeNull();
    expect(screen.getByRole("button", { name: "Retry" })).toBeOnTheScreen();
  });

  it("reads as failed offline with nothing cached, not an endless skeleton", async () => {
    client.setQueryData(["me", "profile"], NAMED);
    onlineManager.setOnline(false);
    await open();
    expect(await screen.findByLabelText(FAILED)).toBeOnTheScreen();
    expect(summaryCalls()).toBe(0);
  });

  it("keeps cached counts offline, with no error", async () => {
    client.setQueryData(["me", "profile"], NAMED);
    client.setQueryData(profileSummaryKey, COUNTS);
    onlineManager.setOnline(false);
    await open();
    expect(await screen.findByLabelText(READY)).toBeOnTheScreen();
    expect(screen.queryByText(PROFILE_CARD_COPY.failed)).toBeNull();
    expect(summaryCalls()).toBe(0);
  });

  it("keeps cached counts when a refetch fails", async () => {
    await open();
    await screen.findByLabelText(READY);
    mockApi.on("GET", SUMMARY, refuse);
    await act(() => client.invalidateQueries({ queryKey: profileSummaryKey }));
    expect(summaryCalls()).toBe(2);
    expect(screen.getByLabelText(READY)).toBeOnTheScreen();
    expect(screen.queryByText(PROFILE_CARD_COPY.failed)).toBeNull();
  });

  it("changes the badge only once a choice is saved, with no recount", async () => {
    let saved = "public";
    mockApi.on("GET", PROFILE, () => ({ ...NAMED, visibility: saved }));
    const write = deferred<object>();
    mockApi.on("PUT", VISIBILITY, async () => {
      await write.promise;
      saved = "private";
      return { ok: true, visibility: saved };
    });
    await open();
    await screen.findByLabelText(READY);
    await userEvent.press(
      screen.getByRole("tab", { name: VISIBILITY_COPY.privateLabel }),
    );
    expect(screen.getByLabelText(READY)).toBeOnTheScreen();
    write.settle({});
    expect(
      await screen.findByLabelText(READY.replace("Public", "Private")),
    ).toBeOnTheScreen();
    expect(summaryCalls()).toBe(1);
  });

  it("keeps the old badge when a choice is refused", async () => {
    mockApi.on("PUT", VISIBILITY, () => {
      throw new ApiError(500, "internal", "Something went wrong.");
    });
    await open();
    await screen.findByLabelText(READY);
    await userEvent.press(
      screen.getByRole("tab", { name: VISIBILITY_COPY.privateLabel }),
    );
    expect(await screen.findByText(/Something went wrong\./)).toBeOnTheScreen();
    expect(screen.getByLabelText(READY)).toBeOnTheScreen();
    expect(summaryCalls()).toBe(1);
  });

  it("leaves out the email line when the account has none", async () => {
    mockSession = { user: {} };
    await open();
    const card = await screen.findByLabelText(READY);
    expect(within(card).getByText("kris")).toBeOnTheScreen();
    expect(screen.queryByText("a@example.test")).toBeNull();
  });

  it("is absent with no username, and asks once a name is claimed", async () => {
    let username: string | null = null;
    mockApi.on("GET", PROFILE, () => ({ ...NAMED, username }));
    mockApi.on("PUT", PROFILE, () => {
      username = "kris";
      return { ok: true, changed: true };
    });
    await open();
    const field = await screen.findByLabelText("Username");
    expect(screen.getByText("a@example.test")).toBeOnTheScreen();
    expect(screen.queryByText("Movies")).toBeNull();
    expect(summaryCalls()).toBe(0);
    await userEvent.type(field, "kris");
    await userEvent.press(
      screen.getByRole("button", { name: ACCOUNT_COPY.saveUsername }),
    );
    expect(await screen.findByLabelText(READY)).toBeOnTheScreen();
  });

  it("is absent signed out, with no request", async () => {
    mockSession = null;
    await open();
    expect(screen.getByText(ACCOUNT_COPY.signedOutTitle)).toBeOnTheScreen();
    expect(screen.queryByText("Movies")).toBeNull();
    expect(mockApi.calls).toEqual([]);
  });

  it("forgets the counts on sign out, so the next account never sees them", async () => {
    await open();
    await screen.findByLabelText(READY);
    await screen.unmount();
    await clearPrivateQueries(client);
    expect(client.getQueryData(profileSummaryKey)).toBeUndefined();
  });

  it.each([
    ["refetches stale counts", 0, 2],
    ["leaves fresh counts alone", 60_000, 1],
  ])(
    "on coming back by a native tab, which keeps Account mounted, %s",
    async (_, staleTime, reads) => {
      client.setDefaultOptions({ queries: { retry: false, staleTime } });
      await renderRouter(
        {
          _layout: () => (
            <NativeTabs>
              <NativeTabs.Trigger name="account" />
              <NativeTabs.Trigger name="library" />
            </NativeTabs>
          ),
          account: () => <AccountScreen />,
          library: () => <Text>Other</Text>,
        },
        { initialUrl: "/account", wrapper: titleWrapper(client) },
      );
      await screen.findByLabelText(READY);
      await act(async () => router.navigate("/library"));
      expect(screen).toHavePathname("/library");
      expect(summaryCalls()).toBe(1);
      await act(async () => router.navigate("/account"));
      expect(screen).toHavePathname("/account");
      await waitFor(() => expect(summaryCalls()).toBe(reads));
    },
  );
});
