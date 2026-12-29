import type { V1PersonProfile } from "@bestats/core/api/v1/people";
import type { V1Profile } from "@bestats/core/api/v1/profile";
import { VISIBILITY_COPY } from "@bestats/core/auth/messages";
import {
  FOLLOW_COPY,
  FOLLOW_ERROR_MESSAGES,
  FOLLOW_QUESTIONS,
} from "@bestats/core/people/follow";
import { PROFILE_PAGE_COPY } from "@bestats/core/people/profile-page";
import { onlineManager, type QueryClient } from "@tanstack/react-query";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { router, Stack } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { AccessibilityInfo, Alert } from "react-native";
import { profileKey, profileSummaryKey } from "@/features/account/account";
import { VisibilityChoiceScreen } from "@/features/account/visibility-choice-screen";
import {
  clearVisibilitySheetHolds,
  markLaunchDone,
} from "@/features/account/visibility-gate-signals";
import { VisibilitySheetGate } from "@/features/account/visibility-sheet-gate";
import { followKeys, peopleKeys } from "@/features/people/people";
import { ProfileScreen } from "@/features/people/profile-screen";
import { forgetWaitingFollow } from "@/features/people/waiting-follow";
import { ApiError } from "@/lib/api";
import { clearPrivateQueries } from "@/lib/query-client";
import { deferred } from "@/test-utils/deferred";
import {
  ANNA,
  ANNA_BLOCKED,
  ANNA_ID,
  ANNA_PRIVATE,
  annaLibraryPath,
  profileLibrary,
} from "@/test-utils/people-fixtures";
import {
  createApiMock,
  testQueryClient,
  titleWrapper,
} from "@/test-utils/title-harness";
import { Text } from "@/ui/text";

/**
 * covers: spec 0046, AC-1 to AC-7, AC-11 and AC-17 on the profile page: the
 * button, its question, the visibility sheet on the way, and the request panel.
 */
const mockApi = createApiMock();
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  apiRequest: (...args: [string, unknown, Record<string, unknown>]) =>
    mockApi.handle(...args),
}));
const mockSession = { user: { id: "user-a", email: "a@example.test" } };
jest.mock("@/lib/session", () => ({
  useSession: () => ({ session: mockSession, loading: false }),
}));
jest.mock("@/lib/env", () => ({
  getPublicEnv: () => ({ EXPO_PUBLIC_API_BASE_URL: "https://api.test" }),
}));

const PERSON = "/api/v1/profiles/anna";
const FOLLOW = `/api/v1/me/following/${ANNA_ID}`;
const REQUEST = `/api/v1/me/follow-requests/${ANNA_ID}`;
const ME = "/api/v1/me/profile";
const VISIBILITY = "/api/v1/me/profile/visibility";
const PROMPT = "/api/v1/me/profile/visibility-prompt";
const CHOSEN: V1Profile = {
  username: "tester_one",
  usernameChangeableAt: null,
  visibility: "private",
  visibilityChosen: true,
  visibilityPromptDismissed: false,
};
const UNCHOSEN: V1Profile = { ...CHOSEN, visibilityChosen: false };

let client: QueryClient;
let me: V1Profile;
let alert: jest.SpyInstance;

function Root() {
  return (
    <>
      <VisibilitySheetGate />
      <Stack />
    </>
  );
}

async function open(profile: V1PersonProfile) {
  mockApi.on("GET", PERSON, () => profile);
  await renderRouter(
    {
      _layout: Root,
      "(tabs)/index": () => <Text>Home</Text>,
      "(tabs)/users/[username]": ProfileScreen,
      "visibility-choice": VisibilityChoiceScreen,
    },
    { initialUrl: "/users/anna", wrapper: titleWrapper(client) },
  );
  // The gate's sheet may already cover the page.
  await screen.findByLabelText(/^anna/, { includeHiddenElements: true });
}

const button = (name: string) => screen.findByRole("button", { name });
const press = async (name: string) => userEvent.press(await button(name));
const lookups = () => mockApi.callsTo("GET", PERSON).length;
const follows = () => mockApi.callsTo("PUT", FOLLOW).length;
const refuse =
  (...args: ConstructorParameters<typeof ApiError>) =>
  () => {
    throw new ApiError(...args);
  };
const notReady = refuse(409, "conflict", "Not ready.", "profile_not_ready");
const offline = refuse(0, "network", "You're offline.");

/** Presses one of the buttons of the last question asked. */
async function answerQuestion(label: string) {
  const options = alert.mock.lastCall?.[2] as {
    text: string;
    onPress?: () => void;
  }[];
  await act(async () =>
    options.find(({ text }) => text === label)?.onPress?.(),
  );
}

beforeEach(() => {
  client = testQueryClient();
  mockApi.reset();
  me = CHOSEN;
  mockApi.on("GET", ME, () => me);
  mockApi.on("GET", annaLibraryPath("tv", "/up-next"), () =>
    profileLibrary("tv", "/up-next"),
  );
  clearVisibilitySheetHolds();
  forgetWaitingFollow();
  markLaunchDone();
  alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
});
afterEach(() => {
  alert.mockRestore();
  client.clear();
});
afterEach(() => act(() => onlineManager.setOnline(true)));

describe("where the button shows · AC-1", () => {
  it.each<[string, V1PersonProfile, string]>([
    ["public", ANNA, "Follow anna"],
    ["private", ANNA_PRIVATE, "Follow anna"],
    ["asked", { ...ANNA_PRIVATE, myFollow: "requested" }, "Requested, anna"],
    ["followed", { ...ANNA, myFollow: "following" }, "Following anna"],
  ])("reads the state of a %s person", async (_, profile, name) => {
    await open(profile);
    expect(await button(name)).toBeEnabled();
  });

  it.each<[string, V1PersonProfile]>([
    ["your own profile", { ...ANNA, access: "self" }],
    ["someone you blocked", ANNA_BLOCKED],
  ])("is not on %s", async (_, profile) => {
    mockApi.on(
      "GET",
      "/api/v1/me/profile/summary",
      () => new Promise(() => {}),
    );
    await open(profile);
    expect(screen.queryByRole("button", { name: /Follow/ })).toBeNull();
  });
});

describe("following", () => {
  it("keeps the old value until the server answers, then counts one more", async () => {
    const answer = deferred<object>();
    mockApi.on("PUT", FOLLOW, () => answer.promise);
    await open(ANNA);
    await press("Follow anna");
    const busy = await button(FOLLOW_COPY.savingSpoken("anna"));
    expect(busy).toBeDisabled();
    expect(screen.getByText("Follow")).toBeOnTheScreen();
    await act(async () => answer.settle({ ok: true, follow: "following" }));
    expect(await button("Following anna")).toBeOnTheScreen();
    expect(screen.getByLabelText(/^anna, Public, 13 followers/)).toBeTruthy();
    expect(lookups()).toBe(1);
  });

  it("shows a request on a private profile", async () => {
    mockApi.on("PUT", FOLLOW, () => ({ ok: true, follow: "requested" }));
    await open(ANNA_PRIVATE);
    await press("Follow anna");
    expect(await button("Requested, anna")).toBeOnTheScreen();
    expect(screen.getByText("Request sent")).toBeOnTheScreen();
    expect(lookups()).toBe(1);
  });

  it("looks again when the owner went private meanwhile · AC-4", async () => {
    await open(ANNA);
    mockApi.on("PUT", FOLLOW, () => ({ ok: true, follow: "requested" }));
    mockApi.on("GET", PERSON, () => ({
      ...ANNA_PRIVATE,
      myFollow: "requested",
    }));
    await press("Follow anna");
    expect(await screen.findByText("This profile is private")).toBeTruthy();
    expect(lookups()).toBe(2);
  });

  it("cancels a request in one tap · AC-3", async () => {
    mockApi.on("DELETE", FOLLOW, () => ({ ok: true }));
    await open({ ...ANNA_PRIVATE, myFollow: "requested" });
    await press("Requested, anna");
    expect(await button("Follow anna")).toBeOnTheScreen();
    expect(alert).not.toHaveBeenCalled();
  });

  it("unfollows a public person in one tap · AC-3", async () => {
    mockApi.on("DELETE", FOLLOW, () => ({ ok: true }));
    await open({ ...ANNA, myFollow: "following" });
    await press("Following anna");
    expect(await button("Follow anna")).toBeOnTheScreen();
    expect(alert).not.toHaveBeenCalled();
  });

  it("asks before leaving a private person, then closes the page · AC-3", async () => {
    mockApi.on("DELETE", FOLLOW, () => ({ ok: true }));
    await open({ ...ANNA, visibility: "private", myFollow: "following" });
    await press("Following anna");
    const { title, body } = FOLLOW_QUESTIONS.unfollowPrivate("anna");
    expect(alert).toHaveBeenCalledWith(title, body, expect.any(Array));
    expect(mockApi.callsTo("DELETE", FOLLOW)).toEqual([]);
    mockApi.on("GET", PERSON, () => ANNA_PRIVATE);
    await answerQuestion(FOLLOW_COPY.unfollow);
    expect(await screen.findByText("This profile is private")).toBeTruthy();
    expect(
      client.getQueriesData({ queryKey: peopleKeys.library(ANNA_ID) }),
    ).toEqual([]);
  });
});

it("says the new state aloud once the server confirms it · AC-2, AC-20", async () => {
  const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
  mockApi.on("PUT", FOLLOW, () => ({ ok: true, follow: "requested" }));
  mockApi.on("DELETE", FOLLOW, () => ({ ok: true }));
  await open(ANNA_PRIVATE);
  await press("Follow anna");
  await button("Requested, anna");
  expect(announce).toHaveBeenLastCalledWith("Requested, anna");
  await press("Requested, anna");
  await button("Follow anna");
  expect(announce).toHaveBeenLastCalledWith("Follow anna");
  announce.mockRestore();
});

describe("what a finished follow reloads · AC-16", () => {
  const summary = () => client.getQueryState(profileSummaryKey);
  const following = () => client.getQueryState(followKeys.list("following"));
  const sent = () => client.getQueryState(followKeys.list("sent-requests"));
  beforeEach(() => {
    client.setQueryData(profileSummaryKey, {});
    client.setQueryData(followKeys.list("following"), {});
    client.setQueryData(followKeys.list("sent-requests"), {});
  });

  it.each<[string, () => unknown]>([
    ["confirmed", () => ({ ok: true, follow: "following" })],
    ["timed out, which may still have been saved", offline],
  ])("marks the counts and both lists old after one %s", async (_, reply) => {
    mockApi.on("PUT", FOLLOW, reply);
    await open(ANNA);
    await press("Follow anna");
    await waitFor(() => expect(summary()?.isInvalidated).toBe(true));
    expect(following()?.isInvalidated).toBe(true);
    expect(sent()?.isInvalidated).toBe(true);
  });

  it("leaves them alone when the session ended, and says nothing · AC-17", async () => {
    mockApi.on("PUT", FOLLOW, refuse(401, "unauthenticated", "Sign in again."));
    await open(ANNA);
    await press("Follow anna");
    await waitFor(() => expect(client.isMutating()).toBe(0));
    expect(await button("Follow anna")).toBeEnabled();
    expect(screen.queryByText("Sign in again.")).toBeNull();
    expect(summary()?.isInvalidated).toBe(false);
  });
});

describe("a write that outlives its session · AC-17", () => {
  const signOut = () =>
    act(() => clearPrivateQueries(client, { removeClient: async () => {} }));

  it.each<[string, () => unknown]>([
    ["is confirmed", () => ({ ok: true, follow: "following" })],
    ["fails", offline],
  ])("changes and says nothing when it %s", async (_, reply) => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    const answer = deferred<void>();
    mockApi.on("PUT", FOLLOW, async () => {
      await answer.promise;
      return reply();
    });
    await open(ANNA);
    await press("Follow anna");
    await signOut();
    announce.mockClear();
    // The next user looks at the same person.
    client.setQueryData(peopleKeys.profile("anna"), ANNA);
    client.setQueryData(profileSummaryKey, {});
    await act(async () => answer.settle());
    expect(client.getQueryData(peopleKeys.profile("anna"))).toEqual(ANNA);
    expect(client.getQueryState(profileSummaryKey)?.isInvalidated).toBe(false);
    expect(screen.queryByText("You're offline.")).toBeNull();
    expect(announce).not.toHaveBeenCalled();
    announce.mockRestore();
  });

  it("never goes on as the next user once the choice was refused · AC-5", async () => {
    const answer = deferred<void>();
    mockApi.on("PUT", FOLLOW, async () => {
      await answer.promise;
      return notReady();
    });
    await open(ANNA);
    await press("Follow anna");
    await signOut();
    // The next user has chosen, so a reload would let the follow through.
    const reads = mockApi.callsTo("GET", ME).length;
    await act(async () => answer.settle());
    await act(async () => {});
    expect(follows()).toBe(1);
    expect(mockApi.callsTo("GET", ME)).toHaveLength(reads);
    expect(screen.queryByText(FOLLOW_COPY.failed)).toBeNull();
  });

  it("stops when the user signs out while their choice is read · AC-5", async () => {
    const answer = deferred<void>();
    mockApi.on("PUT", FOLLOW, notReady);
    await open(ANNA);
    await act(async () => {});
    mockApi.on("GET", ME, async () => {
      await answer.promise;
      return CHOSEN;
    });
    const reads = mockApi.callsTo("GET", ME).length;
    await press("Follow anna");
    await waitFor(() =>
      expect(mockApi.callsTo("GET", ME)).toHaveLength(reads + 1),
    );
    await signOut();
    await act(async () => answer.settle());
    await act(async () => {});
    expect(follows()).toBe(1);
    expect(screen.queryByText(FOLLOW_COPY.failed)).toBeNull();
  });

  it("cannot be sent by a Retry left on screen", async () => {
    mockApi.on("PUT", FOLLOW, offline);
    await open(ANNA);
    await press("Follow anna");
    await button("Retry");
    await signOut();
    await press("Retry");
    expect(follows()).toBe(1);
  });
});

describe("a write that fails · AC-6, AC-17", () => {
  it("says the limit and stays on Follow, with no Retry", async () => {
    const line = FOLLOW_ERROR_MESSAGES.follow_limit_reached;
    mockApi.on(
      "PUT",
      FOLLOW,
      refuse(429, "rate_limited", line, "follow_limit_reached"),
    );
    await open(ANNA);
    await press("Follow anna");
    expect(await screen.findByText(line)).toBeOnTheScreen();
    expect(await button("Follow anna")).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
    expect(follows()).toBe(1);
  });

  it("offers Retry only when it never reached the server", async () => {
    mockApi.on("PUT", FOLLOW, offline);
    await open(ANNA);
    await press("Follow anna");
    await button("Retry");
    expect(follows()).toBe(1);
    mockApi.on("PUT", FOLLOW, () => ({ ok: true, follow: "following" }));
    await press("Retry");
    expect(await button("Following anna")).toBeOnTheScreen();
    expect(screen.queryByText("You're offline.")).toBeNull();
  });

  it("closes an old Retry when the user acts again, so it undoes nothing", async () => {
    mockApi.on("PUT", FOLLOW, offline);
    mockApi.on("DELETE", FOLLOW, () => ({ ok: true }));
    await open(ANNA);
    await press("Follow anna");
    await button("Retry");
    mockApi.on("PUT", FOLLOW, () => ({ ok: true, follow: "following" }));
    await press("Follow anna");
    await press("Following anna");
    await button("Follow anna");
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
    expect(follows()).toBe(2);
  });

  it("changes the page, with no toast, for someone who cannot be followed", async () => {
    const line = FOLLOW_ERROR_MESSAGES.not_found;
    mockApi.on("PUT", FOLLOW, refuse(404, "not_found", line, "not_found"));
    await open(ANNA);
    mockApi.on("GET", PERSON, refuse(404, "not_found", "No."));
    await press("Follow anna");
    expect(
      await screen.findByText("No one with that username"),
    ).toBeOnTheScreen();
    expect(screen.queryByText(line)).toBeNull();
  });
});

it("shows the blocked view, with no toast, for someone you blocked elsewhere · AC-17", async () => {
  const line = FOLLOW_ERROR_MESSAGES.blocked_by_you;
  mockApi.on("PUT", FOLLOW, refuse(409, "conflict", line, "blocked_by_you"));
  await open(ANNA);
  mockApi.on("GET", PERSON, () => ANNA_BLOCKED);
  await press("Follow anna");
  await waitFor(() =>
    expect(screen.queryByRole("button", { name: /Follow/ })).toBeNull(),
  );
  expect(await screen.findByText(PROFILE_PAGE_COPY.blocked)).toBeOnTheScreen();
  expect(screen.queryByText(line)).toBeNull();
});

describe("following before choosing who sees you · AC-5", () => {
  beforeEach(() => {
    // Dismissed, so the gate opens nothing by itself.
    me = { ...UNCHOSEN, visibilityPromptDismissed: true };
    mockApi.on("PUT", FOLLOW, () =>
      me.visibilityChosen ? { ok: true, follow: "following" } : notReady(),
    );
    mockApi.on("PUT", VISIBILITY, () => {
      me = CHOSEN;
      return { ok: true, visibility: "private" };
    });
    mockApi.on("PUT", PROMPT, () => ({ ok: true }));
  });

  it("opens the sheet, and sends the follow once after the choice", async () => {
    await open(ANNA);
    await press("Follow anna");
    await screen.findByText(VISIBILITY_COPY.sheetTitle);
    expect(follows()).toBe(1);
    await press(VISIBILITY_COPY.keepPrivate);
    expect(await button("Following anna")).toBeOnTheScreen();
    expect(follows()).toBe(2);
    expect(mockApi.callsTo("PUT", PROMPT)).toEqual([]);
  });

  it("follows nobody and saves no dismissal when the sheet is closed", async () => {
    await open(ANNA);
    await press("Follow anna");
    await screen.findByText(VISIBILITY_COPY.sheetTitle);
    await press(VISIBILITY_COPY.notNow);
    expect(await button("Follow anna")).toBeEnabled();
    expect(follows()).toBe(1);
    expect(mockApi.callsTo("PUT", PROMPT)).toEqual([]);
  });

  it("does the same after the gate's own sheet closed over this page", async () => {
    me = UNCHOSEN;
    await open(ANNA);
    await screen.findByText(VISIBILITY_COPY.sheetTitle);
    await press(VISIBILITY_COPY.notNow);
    await waitFor(() => expect(mockApi.callsTo("PUT", PROMPT)).toHaveLength(1));
    await press("Follow anna");
    await screen.findByText(VISIBILITY_COPY.sheetTitle);
    await press(VISIBILITY_COPY.notNow);
    expect(await button("Follow anna")).toBeEnabled();
    expect(mockApi.callsTo("PUT", PROMPT)).toHaveLength(1);
  });

  it("sends it again with no sheet when the choice was made elsewhere", async () => {
    let refused = false;
    mockApi.on("PUT", FOLLOW, () => {
      if (refused) return { ok: true, follow: "following" };
      refused = true;
      me = CHOSEN;
      return notReady();
    });
    await open(ANNA);
    await press("Follow anna");
    expect(await button("Following anna")).toBeOnTheScreen();
    expect(screen.queryByText(VISIBILITY_COPY.sheetTitle)).toBeNull();
    expect(follows()).toBe(2);
  });

  it.each<[string, () => never]>([
    ["not found", refuse(404, "not_found", "Refused.", "not_found")],
    ["blocked by you", refuse(409, "conflict", "Refused.", "blocked_by_you")],
  ])(
    "changes the page, with no toast, when that second send is refused as %s · AC-17",
    async (_, refusal) => {
      let refused = false;
      await open(ANNA);
      mockApi.on("PUT", FOLLOW, () => {
        if (refused) return refusal();
        refused = true;
        me = CHOSEN;
        return notReady();
      });
      mockApi.on("GET", PERSON, refuse(404, "not_found", "No."));
      await press("Follow anna");
      expect(
        await screen.findByText("No one with that username"),
      ).toBeOnTheScreen();
      expect(screen.queryByText("Refused.")).toBeNull();
      expect(follows()).toBe(2);
    },
  );

  it("stops at a second refusal, so it can never loop", async () => {
    mockApi.on("PUT", FOLLOW, () => {
      me = CHOSEN;
      return notReady();
    });
    await open(ANNA);
    await press("Follow anna");
    expect(await screen.findByText("Not ready.")).toBeOnTheScreen();
    expect(await button("Follow anna")).toBeEnabled();
    expect(follows()).toBe(2);
    expect(screen.queryByText(VISIBILITY_COPY.sheetTitle)).toBeNull();
  });

  it.each<[string, () => unknown]>([
    ["fails", refuse(500, "internal", "It broke.")],
    ["loses its connection", offline],
  ])("says the plain line when reading the choice %s", async (_, reply) => {
    await open(ANNA);
    mockApi.on("GET", ME, reply);
    await press("Follow anna");
    expect(await screen.findByText(FOLLOW_COPY.failed)).toBeOnTheScreen();
    expect(await button("Follow anna")).toBeEnabled();
    expect(follows()).toBe(1);
  });

  // The app's writes run offline (`lib/query-client.ts`) but its reads pause,
  // and a new read of the same query would join one that already waits.
  it.each<[string, () => void]>([
    ["drops after the refusal", () => {}],
    [
      "had already paused a read of the choice",
      () => {
        onlineManager.setOnline(false);
        void client.refetchQueries({ queryKey: profileKey });
      },
    ],
  ])(
    "neither hangs nor follows later when the connection %s · AC-17",
    async (_, before) => {
      client.setDefaultOptions({
        queries: { retry: false },
        mutations: { retry: false, networkMode: "always" },
      });
      await open(ANNA);
      await waitFor(() => expect(client.isFetching()).toBe(0));
      mockApi.on("PUT", FOLLOW, () => {
        onlineManager.setOnline(false);
        mockApi.on("GET", ME, offline);
        return notReady();
      });
      await act(async () => before());
      await press("Follow anna");
      expect(await screen.findByText(FOLLOW_COPY.failed)).toBeOnTheScreen();
      expect(await button("Follow anna")).toBeEnabled();
      me = CHOSEN;
      mockApi.on("GET", ME, () => me);
      await act(async () => onlineManager.setOnline(true));
      await waitFor(() => expect(client.isFetching()).toBe(0));
      expect(follows()).toBe(1);
    },
  );

  it("points to Account when there is no username", async () => {
    me = { ...UNCHOSEN, username: null };
    await open(ANNA);
    await press("Follow anna");
    expect(await screen.findByText(FOLLOW_COPY.noUsername)).toBeOnTheScreen();
    expect(screen.queryByText(VISIBILITY_COPY.sheetTitle)).toBeNull();
  });

  it("opens no sheet over another page", async () => {
    const answer = deferred<void>();
    mockApi.on("PUT", FOLLOW, async () => {
      await answer.promise;
      return notReady();
    });
    await open(ANNA);
    await press("Follow anna");
    await act(async () => router.push("/"));
    await screen.findByText("Home");
    await act(async () => answer.settle());
    await waitFor(() => expect(client.isMutating()).toBe(0));
    expect(screen.queryByText(VISIBILITY_COPY.sheetTitle)).toBeNull();
  });
});

describe("someone who follows you, or asked to · AC-7", () => {
  const ASKED: V1PersonProfile = { ...ANNA, theirFollow: "requested" };

  it("says Follows you, aloud too", async () => {
    await open({ ...ANNA, theirFollow: "following" });
    expect(screen.getByText("Follows you")).toBeOnTheScreen();
    expect(screen.getByLabelText(/^anna.*Follows you/)).toBeOnTheScreen();
  });

  it("approves in one tap", async () => {
    mockApi.on("PUT", REQUEST, () => ({ ok: true }));
    await open(ASKED);
    expect(screen.getByText("anna asked to follow you")).toBeOnTheScreen();
    await press("Approve anna's request");
    expect(await screen.findByText("Follows you")).toBeOnTheScreen();
    expect(screen.queryByText("anna asked to follow you")).toBeNull();
    expect(lookups()).toBe(1);
  });

  it.each([
    ["Approve", "PUT", FOLLOW_COPY.approvedSpoken("anna")],
    ["Decline", "DELETE", FOLLOW_COPY.declinedSpoken("anna")],
  ] as const)("says %s is done aloud · AC-20", async (label, method, said) => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    announce.mockClear();
    const answer = deferred<object>();
    mockApi.on(method, REQUEST, () => answer.promise);
    await open(ASKED);
    await press(`${label} anna's request`);
    if (label === "Decline") await answerQuestion(FOLLOW_COPY.decline);
    expect(mockApi.callsTo(method, REQUEST)).toHaveLength(1);
    expect(announce).not.toHaveBeenCalledWith(said);
    await act(async () => answer.settle({ ok: true }));
    await waitFor(() => expect(announce).toHaveBeenLastCalledWith(said));
    announce.mockRestore();
  });

  it("turns every control about them off while one answer is out", async () => {
    const answer = deferred<object>();
    mockApi.on("PUT", REQUEST, () => answer.promise);
    await open(ASKED);
    await press("Approve anna's request");
    for (const name of [
      "Approve anna's request",
      "Decline anna's request",
      FOLLOW_COPY.savingSpoken("anna"),
    ]) {
      expect(await button(name)).toBeDisabled();
    }
    await act(async () => answer.settle({ ok: true }));
    expect(await button("Follow anna")).toBeEnabled();
  });

  it("asks before declining", async () => {
    mockApi.on("DELETE", REQUEST, () => ({ ok: true }));
    await open(ASKED);
    await press("Decline anna's request");
    expect(mockApi.callsTo("DELETE", REQUEST)).toEqual([]);
    await answerQuestion(FOLLOW_COPY.decline);
    await waitFor(() =>
      expect(screen.queryByText("anna asked to follow you")).toBeNull(),
    );
    expect(screen.queryByText("Follows you")).toBeNull();
  });

  it("says so when a declined request was approved elsewhere · AC-11", async () => {
    mockApi.on(
      "DELETE",
      REQUEST,
      refuse(404, "not_found", FOLLOW_COPY.gone, "request_gone"),
    );
    await open(ASKED);
    await press("Decline anna's request");
    await answerQuestion(FOLLOW_COPY.decline);
    expect(await screen.findByText(FOLLOW_COPY.gone)).toBeOnTheScreen();
    expect(await screen.findByText("Follows you")).toBeOnTheScreen();
  });

  it("says so when the request was taken back · AC-11", async () => {
    mockApi.on(
      "PUT",
      REQUEST,
      refuse(404, "not_found", FOLLOW_COPY.gone, "request_gone"),
    );
    await open(ASKED);
    await press("Approve anna's request");
    expect(await screen.findByText(FOLLOW_COPY.gone)).toBeOnTheScreen();
    expect(screen.queryByText("anna asked to follow you")).toBeNull();
    expect(screen.queryByText("Follows you")).toBeNull();
  });
});
