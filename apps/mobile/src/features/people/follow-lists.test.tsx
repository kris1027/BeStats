import type { V1ListedPerson, V1PeoplePage } from "@bestats/core/api/v1/people";
import {
  BLOCK_COPY,
  FOLLOW_COPY,
  FOLLOW_QUESTIONS,
} from "@bestats/core/people/follow";
import { onlineManager, type QueryClient } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  screen,
  userEvent,
  waitFor,
} from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { AccessibilityInfo, Alert } from "react-native";
import {
  BlockedScreen,
  FollowersScreen,
  FollowingScreen,
  FollowRequestsScreen,
} from "@/features/people/follow-lists";
import { peopleKeys } from "@/features/people/people";
import { ApiError } from "@/lib/api";
import { deferred } from "@/test-utils/deferred";
import { refuseOutdated, UPDATE_LINE } from "@/test-utils/outdated-app";
import { ANNA, ANNA_ID } from "@/test-utils/people-fixtures";
import {
  createApiMock,
  testQueryClient,
  titleWrapper,
} from "@/test-utils/title-harness";

/** covers: spec 0046, AC-9 to AC-13 and AC-17, and spec 0047, AC-11, on the list screens. */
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

const ANNA_ROW: V1ListedPerson = { userId: ANNA_ID, username: "anna" };
const BOB: V1ListedPerson = {
  userId: "22222222-2222-4222-8222-222222222222",
  username: "bob",
};
const page = (
  people: V1ListedPerson[],
  extra: Partial<V1PeoplePage> = {},
): V1PeoplePage => ({
  people,
  total: people.length,
  page: 1,
  pageSize: 50,
  nextPage: null,
  ...extra,
});
const list = (name: string, number = 1) => `/api/v1/me/${name}?page=${number}`;
const answer = (name: string, value: V1PeoplePage) =>
  mockApi.on("GET", list(name), () => value);
const fail = (status: number, code: "internal" | "network") => () => {
  throw new ApiError(status, code, "It broke.");
};

let client: QueryClient;
let alert: jest.SpyInstance;

const open = (
  name: "follow-requests" | "followers" | "following" | "blocked",
) =>
  renderRouter(
    {
      "follow-requests": FollowRequestsScreen,
      followers: FollowersScreen,
      following: FollowingScreen,
      blocked: BlockedScreen,
      "users/[username]": () => null,
      "sign-in": () => null,
    },
    { initialUrl: `/${name}`, wrapper: titleWrapper(client) },
  );
const press = async (name: string) =>
  userEvent.press(await screen.findByRole("button", { name }));

beforeEach(() => {
  client = testQueryClient();
  mockApi.reset();
  mockSession = { user: { id: "user-a" } };
  alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
});
afterEach(() => {
  alert.mockRestore();
  client.clear();
});
afterEach(() => act(() => onlineManager.setOnline(true)));

describe("answering requests · AC-10", () => {
  beforeEach(() => answer("follow-requests", page([ANNA_ROW, BOB])));

  it("takes the row off only once the server confirms", async () => {
    const write = deferred<object>();
    mockApi.on(
      "PUT",
      `/api/v1/me/follow-requests/${ANNA_ID}`,
      () => write.promise,
    );
    await open("follow-requests");
    await press("Approve anna's request");
    expect(alert).not.toHaveBeenCalled();
    for (const name of ["Approve anna's request", "Decline anna's request"]) {
      expect(screen.getByRole("button", { name })).toBeDisabled();
    }
    expect(
      screen.getByRole("button", { name: "Approve bob's request" }),
    ).toBeEnabled();
    answer("follow-requests", page([BOB]));
    await act(async () => write.settle({ ok: true }));
    await waitFor(() => expect(screen.queryByText("anna")).toBeNull());
    expect(screen.getByText("bob")).toBeOnTheScreen();
    await waitFor(() =>
      expect(mockApi.callsTo("GET", list("follow-requests"))).toHaveLength(2),
    );
  });

  it("keeps the row and offers Retry when the answer never came", async () => {
    mockApi.on(
      "PUT",
      `/api/v1/me/follow-requests/${ANNA_ID}`,
      fail(0, "network"),
    );
    await open("follow-requests");
    await press("Approve anna's request");
    expect(await screen.findByRole("button", { name: "Retry" })).toBeTruthy();
    expect(screen.getByText("anna")).toBeOnTheScreen();
    // The write may still have been saved, so the list reads again.
    await waitFor(() =>
      expect(mockApi.callsTo("GET", list("follow-requests"))).toHaveLength(2),
    );
  });

  it("keeps the rows when the reload fails too · AC-17", async () => {
    mockApi.on(
      "PUT",
      `/api/v1/me/follow-requests/${ANNA_ID}`,
      fail(500, "internal"),
    );
    await open("follow-requests");
    await screen.findByText("anna");
    mockApi.on("GET", list("follow-requests"), fail(500, "internal"));
    await press("Approve anna's request");
    expect(await screen.findByText(FOLLOW_COPY.listFailed)).toBeOnTheScreen();
    expect(screen.getByText("anna")).toBeOnTheScreen();
    expect(screen.queryByText(FOLLOW_COPY.listFailedTitle)).toBeNull();
    answer("follow-requests", page([BOB]));
    await press("Retry");
    await waitFor(() => expect(screen.queryByText("anna")).toBeNull());
    expect(screen.getByText("bob")).toBeOnTheScreen();
    expect(screen.queryByText(FOLLOW_COPY.listFailed)).toBeNull();
  });

  it("says when a request is gone, and reloads · AC-11", async () => {
    mockApi.on("PUT", `/api/v1/me/follow-requests/${ANNA_ID}`, () => {
      throw new ApiError(404, "not_found", FOLLOW_COPY.gone, "request_gone");
    });
    await open("follow-requests");
    await screen.findByText("anna");
    answer("follow-requests", page([BOB]));
    await press("Approve anna's request");
    expect(await screen.findByText(FOLLOW_COPY.gone)).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByText("anna")).toBeNull());
  });
});

it("keeps the follower when a declined request was approved elsewhere · AC-11", async () => {
  answer("follow-requests", page([ANNA_ROW]));
  mockApi.on("DELETE", `/api/v1/me/follow-requests/${ANNA_ID}`, () => {
    throw new ApiError(404, "not_found", FOLLOW_COPY.gone, "request_gone");
  });
  client.setQueryData(peopleKeys.profile("anna"), {
    ...ANNA,
    theirFollow: "requested",
  });
  await open("follow-requests");
  await press("Decline anna's request");
  answer("follow-requests", page([]));
  await act(async () => alert.mock.lastCall?.[2][1].onPress());
  expect(await screen.findByText(FOLLOW_COPY.gone)).toBeOnTheScreen();
  expect(await screen.findByText(FOLLOW_COPY.emptyRequests)).toBeOnTheScreen();
  expect(client.getQueryData(peopleKeys.profile("anna"))).toMatchObject({
    theirFollow: "following",
  });
});

it("drops a private person's cached library when unfollowed here · AC-4", async () => {
  answer("following", page([ANNA_ROW]));
  mockApi.on("DELETE", `/api/v1/me/following/${ANNA_ID}`, () => ({ ok: true }));
  client.setQueryData(peopleKeys.profile("anna"), {
    ...ANNA,
    visibility: "private",
    myFollow: "following",
  });
  client.setQueryData([...peopleKeys.library(ANNA_ID), "tv"], "her shows");
  await open("following");
  await press("Unfollow anna");
  answer("following", page([]));
  await act(async () => alert.mock.lastCall?.[2][1].onPress());
  await waitFor(() => expect(screen.queryByText("anna")).toBeNull());
  expect(client.getQueryData(peopleKeys.profile("anna"))).toBeUndefined();
  expect(
    client.getQueriesData({ queryKey: peopleKeys.library(ANNA_ID) }),
  ).toEqual([]);
});

describe("what asks first · AC-10", () => {
  it.each([
    [
      "follow-requests",
      "Decline anna's request",
      FOLLOW_QUESTIONS.decline("anna"),
    ],
    ["followers", "Remove anna", FOLLOW_QUESTIONS.remove("anna")],
    ["following", "Unfollow anna", FOLLOW_QUESTIONS.unfollowListed("anna")],
  ] as const)("%s", async (name, spoken, question) => {
    const path = `/api/v1/me/${name}/${ANNA_ID}`;
    answer(name, page([ANNA_ROW]));
    mockApi.on("DELETE", path, () => ({ ok: true }));
    await open(name);
    await press(spoken);
    expect(alert).toHaveBeenCalledWith(
      question.title,
      question.body,
      expect.any(Array),
    );
    expect(mockApi.callsTo("DELETE", path)).toEqual([]);
    const [cancel, confirm] = alert.mock.lastCall?.[2] ?? [];
    expect(cancel).toMatchObject({ style: "cancel" });
    answer(name, page([]));
    await act(async () => confirm.onPress());
    expect(mockApi.callsTo("DELETE", path)).toHaveLength(1);
    await waitFor(() => expect(screen.queryByText("anna")).toBeNull());
  });

  it("cancels a sent request in one tap", async () => {
    const path = `/api/v1/me/following/${ANNA_ID}`;
    answer("following", page([]));
    answer("sent-requests", page([ANNA_ROW]));
    mockApi.on("DELETE", path, () => ({ ok: true }));
    await open("following");
    expect(
      await screen.findByText(FOLLOW_COPY.emptyFollowing),
    ).toBeOnTheScreen();
    await userEvent.press(screen.getByRole("tab", { name: "Requested" }));
    await screen.findByText("anna");
    answer("sent-requests", page([]));
    await press("Cancel your request to anna");
    expect(alert).not.toHaveBeenCalled();
    expect(
      await screen.findByText(FOLLOW_COPY.emptyRequested),
    ).toBeOnTheScreen();
  });
});

it.each([
  ["follow-requests", "PUT", "approve"],
  ["follow-requests", "DELETE", "decline"],
  ["followers", "DELETE", "remove"],
  ["following", "DELETE", "unfollow"],
  ["sent-requests", "DELETE", "cancel"],
] as const)(
  "in %s, %s: says the %s is done aloud · AC-20",
  async (name, method, action) => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    announce.mockClear();
    const write = deferred<object>();
    const sent = name === "sent-requests";
    const screenName = sent ? "following" : name;
    const said = {
      approve: FOLLOW_COPY.approvedSpoken,
      decline: FOLLOW_COPY.declinedSpoken,
      remove: FOLLOW_COPY.removedSpoken,
      unfollow: FOLLOW_COPY.unfollowedSpoken,
      cancel: FOLLOW_COPY.canceledSpoken,
    }[action]("anna");
    answer("following", page([]));
    answer(name, page([ANNA_ROW]));
    mockApi.on(
      method,
      `/api/v1/me/${screenName}/${ANNA_ID}`,
      () => write.promise,
    );
    await open(screenName);
    if (sent) {
      await userEvent.press(
        await screen.findByRole("tab", { name: "Requested" }),
      );
    }
    await press(FOLLOW_COPY[`${action}Spoken`]("anna"));
    answer(name, page([]));
    const confirm = alert.mock.lastCall?.[2][1];
    if (confirm) await act(async () => confirm.onPress());
    expect(announce).not.toHaveBeenCalledWith(said);
    await act(async () => write.settle({ ok: true }));
    await waitFor(() => expect(announce).toHaveBeenCalledWith(said));
    announce.mockRestore();
  },
);

describe("opening someone · AC-9", () => {
  it("drops a cached profile that disagrees with the list", async () => {
    client.setQueryData(peopleKeys.profile("anna"), ANNA);
    answer("follow-requests", page([ANNA_ROW]));
    await open("follow-requests");
    await press("anna");
    expect(screen).toHavePathname("/users/anna");
    expect(client.getQueryData(peopleKeys.profile("anna"))).toBeUndefined();
  });
});

describe.each([
  ["followers", FOLLOW_COPY.followers, FOLLOW_COPY.emptyFollowers],
  ["blocked", BLOCK_COPY.blocked, BLOCK_COPY.empty],
] as const)(
  "the states of %s · AC-13; spec 0047, AC-11",
  (name, label, empty) => {
    it("loads, then reads empty", async () => {
      const read = deferred<V1PeoplePage>();
      mockApi.on("GET", list(name), () => read.promise);
      await open(name);
      expect(screen.getByLabelText(FOLLOW_COPY.loading)).toBeOnTheScreen();
      await act(async () => read.settle(page([])));
      expect(await screen.findByText(empty)).toBeOnTheScreen();
    });

    it("fails with Retry", async () => {
      mockApi.on("GET", list(name), fail(500, "internal"));
      await open(name);
      expect(
        await screen.findByText(FOLLOW_COPY.listFailedTitle),
      ).toBeOnTheScreen();
      answer(name, page([ANNA_ROW]));
      await press("Retry");
      expect(await screen.findByText("anna")).toBeOnTheScreen();
    });

    it("fails offline, never an endless skeleton", async () => {
      await act(() => onlineManager.setOnline(false));
      await open(name);
      expect(
        await screen.findByText(FOLLOW_COPY.listFailedTitle),
      ).toBeOnTheScreen();
      expect(screen.queryByLabelText(FOLLOW_COPY.loading)).toBeNull();
    });

    it("asks nothing signed out", async () => {
      mockSession = null;
      await open(name);
      expect(screen.getByText(FOLLOW_COPY.signedOutTitle)).toBeOnTheScreen();
      expect(mockApi.calls).toEqual([]);
      await press("Sign in");
      expect(screen).toHavePathname("/sign-in");
    });

    it("reads the list again on a pull", async () => {
      answer(name, page([ANNA_ROW]));
      await open(name);
      await screen.findByText("anna");
      answer(name, page([BOB, ANNA_ROW]));
      const [scroll] = screen.container.queryAll(
        (node) => node.props.refreshControl !== undefined,
      );
      await act(async () => scroll.props.refreshControl.props.onRefresh());
      expect(await screen.findByText("bob")).toBeOnTheScreen();
    });

    it("keeps the people when a pull fails, and says so", async () => {
      answer(name, page([ANNA_ROW]));
      await open(name);
      await screen.findByText("anna");
      mockApi.on("GET", list(name), fail(500, "internal"));
      const [scroll] = screen.container.queryAll(
        (node) => node.props.refreshControl !== undefined,
      );
      await act(async () => scroll.props.refreshControl.props.onRefresh());
      // Once in the toast and once under the list, beside Retry.
      await waitFor(() =>
        expect(screen.getAllByText(FOLLOW_COPY.listFailed)).toHaveLength(2),
      );
      expect(screen.getByText("anna")).toBeOnTheScreen();
    });

    // covers: spec 0048, AC-8
    it("asks for an update when the app is too old", async () => {
      mockApi.on("GET", list(name), refuseOutdated);
      await open(name);
      expect(await screen.findByText(UPDATE_LINE)).toBeOnTheScreen();
      expect(screen.queryByText(FOLLOW_COPY.listFailedTitle)).toBeNull();
      expect(screen.queryByText(FOLLOW_COPY.listFailed)).toBeNull();
    });

    it("asks for an update when a pull finds the app too old", async () => {
      answer(name, page([ANNA_ROW]));
      await open(name);
      await screen.findByText("anna");
      mockApi.on("GET", list(name), refuseOutdated);
      const [scroll] = screen.container.queryAll(
        (node) => node.props.refreshControl !== undefined,
      );
      await act(async () => scroll.props.refreshControl.props.onRefresh());
      // Once in the toast and once under the list, beside Retry.
      await waitFor(() =>
        expect(screen.getAllByText(UPDATE_LINE)).toHaveLength(2),
      );
      expect(screen.queryByText(FOLLOW_COPY.listFailed)).toBeNull();
      expect(screen.getByText("anna")).toBeOnTheScreen();
    });

    it("asks for no page past the last one", async () => {
      answer(name, page([ANNA_ROW]));
      await open(name);
      await screen.findByText("anna");
      await fireEvent(
        screen.getByLabelText(label, { exact: true }),
        "endReached",
      );
      expect(mockApi.calls).toHaveLength(1);
    });

    it("keeps the people when the next page fails, and shows nobody twice", async () => {
      answer(name, page([ANNA_ROW], { total: 2, nextPage: 2 }));
      mockApi.on("GET", list(name, 2), fail(500, "internal"));
      await open(name);
      await screen.findByText("anna");
      await fireEvent(
        screen.getByLabelText(label, { exact: true }),
        "endReached",
      );
      expect(await screen.findByText(FOLLOW_COPY.listFailed)).toBeOnTheScreen();
      expect(screen.getByText("anna")).toBeOnTheScreen();
      mockApi.on("GET", list(name, 2), () =>
        page([ANNA_ROW, BOB], { total: 2, page: 2 }),
      );
      await press("Retry");
      expect(await screen.findByText("bob")).toBeOnTheScreen();
      expect(screen.getAllByText("anna")).toHaveLength(1);
    });
  },
);
