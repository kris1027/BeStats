import type { V1Profile } from "@bestats/core/api/v1/profile";
import { VISIBILITY_COPY } from "@bestats/core/auth/messages";
import type { QueryClient } from "@tanstack/react-query";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { router, Stack } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { VisibilityChoiceScreen } from "@/features/account/visibility-choice-screen";
import {
  clearVisibilitySheetHolds,
  markLaunchDone,
} from "@/features/account/visibility-gate-signals";
import {
  VisibilitySheetGate,
  visibilitySheetDue,
} from "@/features/account/visibility-sheet-gate";
import {
  rememberFollow,
  takeWaitingFollow,
} from "@/features/people/waiting-follow";
import { ApiError } from "@/lib/api";
import { deferred } from "@/test-utils/deferred";
import {
  createApiMock,
  testQueryClient,
  titleWrapper,
} from "@/test-utils/title-harness";
import { Text } from "@/ui/text";

/**
 * covers: spec 0043, AC-3 (when the sheet opens), AC-4 (its choices), AC-5
 * (every other way out is a dismissal, once per session), AC-6 (until a
 * choice, nothing becomes public).
 */
const mockApi = createApiMock();
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  apiRequest: (...args: [string, unknown, Record<string, unknown>]) =>
    mockApi.handle(...args),
}));

let mockSession: { user: { id: string } } | null = { user: { id: "user-a" } };
const mockListeners = new Set<() => void>();
function setSession(next: typeof mockSession) {
  mockSession = next;
  for (const listener of mockListeners) listener();
}
jest.mock("@/lib/session", () => {
  const { useSyncExternalStore } = jest.requireActual("react");
  return {
    useSession: () => ({
      session: useSyncExternalStore(
        (listener: () => void) => {
          mockListeners.add(listener);
          return () => mockListeners.delete(listener);
        },
        () => mockSession,
      ),
      loading: false,
    }),
  };
});

jest.mock("@/lib/env", () => ({
  getPublicEnv: () => ({ EXPO_PUBLIC_API_BASE_URL: "https://api.test" }),
}));

const PROFILE = "/api/v1/me/profile";
const VISIBILITY = "/api/v1/me/profile/visibility";
const PROMPT = "/api/v1/me/profile/visibility-prompt";
const UNCHOSEN: V1Profile = {
  username: "tester_one",
  usernameChangeableAt: null,
  visibility: "private",
  visibilityChosen: false,
  visibilityPromptDismissed: false,
};

let client: QueryClient;

function Root() {
  return (
    <>
      <VisibilitySheetGate />
      <Stack />
    </>
  );
}

async function launch(profile: () => V1Profile = () => UNCHOSEN) {
  mockApi.on("GET", PROFILE, profile);
  await renderRouter(
    {
      _layout: Root,
      "(tabs)/index": () => <Text>Home</Text>,
      "sign-in": () => <Text>Sign in screen</Text>,
      "movies/[id]": () => <Text>Movie page</Text>,
      "visibility-choice": VisibilityChoiceScreen,
    },
    { initialUrl: "/", wrapper: titleWrapper(client) },
  );
}

const sheetTitle = () => screen.queryByText(VISIBILITY_COPY.sheetTitle);

beforeEach(() => {
  client = testQueryClient();
  mockApi.reset();
  mockSession = { user: { id: "user-a" } };
  clearVisibilitySheetHolds();
  markLaunchDone();
  jest.clearAllMocks();
});

describe("visibilitySheetDue", () => {
  const base = {
    userId: "user-a",
    launchDone: true,
    signUpRunning: false,
    held: new Set<string>(),
    firstSegment: "(tabs)",
    freshProfile: UNCHOSEN,
  };

  it("opens for a named, unchosen, undismissed account in the tabs", () => {
    expect(visibilitySheetDue(base)).toBe(true);
  });

  it.each([
    ["signed out", { userId: null }],
    ["the launch animation still up", { launchDone: false }],
    ["sign up running", { signUpRunning: true }],
    ["already shown this session", { held: new Set(["user-a"]) }],
    ["a modal up", { firstSegment: "sign-in" }],
    [
      "no fresh read (loading, failed or only persisted)",
      { freshProfile: undefined },
    ],
    ["no username", { freshProfile: { ...UNCHOSEN, username: null } }],
    [
      "a choice made",
      { freshProfile: { ...UNCHOSEN, visibilityChosen: true } },
    ],
    [
      "the prompt dismissed",
      { freshProfile: { ...UNCHOSEN, visibilityPromptDismissed: true } },
    ],
  ])("stays shut with %s", (_, change) => {
    expect(visibilitySheetDue({ ...base, ...change })).toBe(false);
  });

  it("keeps the hold per user", () => {
    expect(
      visibilitySheetDue({ ...base, held: new Set(["someone-else"]) }),
    ).toBe(true);
  });
});

describe("the one time sheet", () => {
  it("never opens from a persisted profile alone", async () => {
    client.setQueryData(["me", "profile"], UNCHOSEN);
    const read = deferred<V1Profile>();
    await launch(() => read.promise as never);
    await screen.findByText("Home");
    expect(sheetTitle()).toBeNull();
    await act(async () => read.settle(UNCHOSEN));
    expect(
      await screen.findByText(VISIBILITY_COPY.sheetTitle),
    ).toBeOnTheScreen();
  });

  it("reads again at launch even when the persisted copy is still fresh", async () => {
    // The app's own stale time, which kept a restored copy from refetching.
    client.setDefaultOptions({ queries: { retry: false, staleTime: 60_000 } });
    client.setQueryData(["me", "profile"], {
      ...UNCHOSEN,
      visibilityChosen: true,
    });
    await launch();
    expect(
      await screen.findByText(VISIBILITY_COPY.sheetTitle),
    ).toBeOnTheScreen();
    expect(mockApi.callsTo("GET", PROFILE)).toHaveLength(1);
  });

  it("shows both choices as equal buttons, the links and Not now", async () => {
    await launch();
    await screen.findByText(VISIBILITY_COPY.sheetTitle);
    for (const text of [
      VISIBILITY_COPY.sheetBody,
      VISIBILITY_COPY.policyLine,
      VISIBILITY_COPY.never,
    ]) {
      expect(screen.getByText(text)).toBeOnTheScreen();
    }
    expect(
      screen.getByRole("button", { name: VISIBILITY_COPY.makePublic }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: VISIBILITY_COPY.keepPrivate }),
    ).toBeOnTheScreen();
    // renderRouter mocks expo-linking itself, so About's tests cover where
    // these open; here both are present and named as links.
    expect(
      screen.getByRole("link", {
        name: "Privacy Policy, opens in the browser",
      }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole("link", {
        name: "Terms of Service, opens in the browser",
      }),
    ).toBeOnTheScreen();
  });

  it("closes after a confirmed choice, with no dismissal", async () => {
    let profile = UNCHOSEN;
    const write = deferred<object>();
    mockApi.on("PUT", VISIBILITY, async () => {
      await write.promise;
      profile = { ...UNCHOSEN, visibility: "private", visibilityChosen: true };
      return { ok: true, visibility: "private" };
    });
    await launch(() => profile);
    await screen.findByText(VISIBILITY_COPY.sheetTitle);
    await userEvent.press(
      screen.getByRole("button", { name: VISIBILITY_COPY.keepPrivate }),
    );
    // Every action waits while the choice saves.
    expect(
      screen.getByRole("button", { name: VISIBILITY_COPY.saving }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: VISIBILITY_COPY.makePublic }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: VISIBILITY_COPY.notNow }),
    ).toBeDisabled();
    expect(sheetTitle()).toBeOnTheScreen();
    await act(async () => write.settle({}));
    await waitFor(() => expect(sheetTitle()).toBeNull());
    expect(mockApi.callsTo("PUT", VISIBILITY)[0]?.body).toEqual({
      visibility: "private",
    });
    expect(mockApi.callsTo("PUT", PROMPT)).toEqual([]);
  });

  it("keeps the sheet open with the error when a choice fails", async () => {
    mockApi.on("PUT", VISIBILITY, () => {
      throw new ApiError(
        409,
        "conflict",
        "Choose a username first.",
        "username_required",
      );
    });
    await launch();
    await screen.findByText(VISIBILITY_COPY.sheetTitle);
    await userEvent.press(
      screen.getByRole("button", { name: VISIBILITY_COPY.makePublic }),
    );
    expect(
      await screen.findByText("Choose a username first."),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: VISIBILITY_COPY.makePublic }),
    ).toBeEnabled();
    expect(mockApi.callsTo("PUT", PROMPT)).toEqual([]);
  });

  it("saves Not now and never asks again once the server has it", async () => {
    let profile = UNCHOSEN;
    mockApi.on("PUT", PROMPT, () => {
      profile = { ...UNCHOSEN, visibilityPromptDismissed: true };
      return { ok: true };
    });
    await launch(() => profile);
    await screen.findByText(VISIBILITY_COPY.sheetTitle);
    await userEvent.press(
      screen.getByRole("button", { name: VISIBILITY_COPY.notNow }),
    );
    await waitFor(() => expect(sheetTitle()).toBeNull());
    await waitFor(() => expect(mockApi.callsTo("PUT", PROMPT)).toHaveLength(1));
    expect(mockApi.callsTo("PUT", VISIBILITY)).toEqual([]);
    await waitFor(() => expect(mockApi.callsTo("GET", PROFILE).length).toBe(2));
    expect(sheetTitle()).toBeNull();
  });

  // covers: spec 0043, AC-5 (only a close back to where the sheet opened is
  // a dismissal; an app link that moves the route elsewhere is not)
  it("sends no dismissal when an app link moves away from the sheet", async () => {
    mockApi.on("PUT", PROMPT, () => ({ ok: true }));
    await launch();
    await screen.findByText(VISIBILITY_COPY.sheetTitle);
    await act(async () => router.push("/movies/550"));
    expect(await screen.findByText("Movie page")).toBeOnTheScreen();
    expect(mockApi.callsTo("PUT", PROMPT)).toEqual([]);
    // Coming back to the sheet makes it the open sheet again.
    await act(async () => router.back());
    await screen.findByText(VISIBILITY_COPY.sheetTitle);
    await userEvent.press(
      screen.getByRole("button", { name: VISIBILITY_COPY.notNow }),
    );
    await waitFor(() => expect(mockApi.callsTo("PUT", PROMPT)).toHaveLength(1));
  });

  it("says so when Not now fails, and does not ask again this session", async () => {
    mockApi.on("PUT", PROMPT, () => {
      throw new ApiError(500, "internal", "Something went wrong.");
    });
    await launch();
    await screen.findByText(VISIBILITY_COPY.sheetTitle);
    await userEvent.press(
      screen.getByRole("button", { name: VISIBILITY_COPY.notNow }),
    );
    expect(
      await screen.findByText(VISIBILITY_COPY.dismissFailed),
    ).toBeOnTheScreen();
    await act(async () => {
      await client.invalidateQueries({ queryKey: ["me", "profile"] });
    });
    expect(sheetTitle()).toBeNull();
  });

  // covers: spec 0043, AC-4, AC-5 (a 401 signs out through apiRequest, so
  // no "we'll ask again" toast claims anything)
  it("shows no toast when Not now meets an expired session", async () => {
    mockApi.on("PUT", PROMPT, () => {
      throw new ApiError(401, "unauthenticated", "Please sign in again.");
    });
    await launch();
    await screen.findByText(VISIBILITY_COPY.sheetTitle);
    await userEvent.press(
      screen.getByRole("button", { name: VISIBILITY_COPY.notNow }),
    );
    await waitFor(() => expect(mockApi.callsTo("PUT", PROMPT)).toHaveLength(1));
    await waitFor(() => expect(sheetTitle()).toBeNull());
    expect(screen.queryByText(VISIBILITY_COPY.dismissFailed)).toBeNull();
  });

  // covers: spec 0043, AC-5 (the session flag is cleared on sign out)
  it("asks again after a sign out and a fresh sign in", async () => {
    await launch();
    await screen.findByText(VISIBILITY_COPY.sheetTitle);
    await act(async () => setSession(null));
    await waitFor(() => expect(sheetTitle()).toBeNull());
    await act(async () => setSession({ user: { id: "user-a" } }));
    expect(
      await screen.findByText(VISIBILITY_COPY.sheetTitle),
    ).toBeOnTheScreen();
    expect(mockApi.callsTo("PUT", PROMPT)).toEqual([]);
  });

  // covers: spec 0046, AC-5; AGENTS.md section 11
  it("drops a follow that waits for the choice when the account signs out", async () => {
    await launch();
    await screen.findByText(VISIBILITY_COPY.sheetTitle);
    const follow = { by: "user-a", userId: "anna-id" };
    rememberFollow(follow);
    await act(async () => setSession(null));
    await waitFor(() => expect(sheetTitle()).toBeNull());
    expect(takeWaitingFollow(follow)).toBe(false);
  });

  it("waits while a modal is up", async () => {
    mockApi.on("GET", PROFILE, () => UNCHOSEN);
    await renderRouter(
      {
        _layout: Root,
        "(tabs)/index": () => <Text>Home</Text>,
        "sign-in": () => <Text>Sign in screen</Text>,
        "visibility-choice": VisibilityChoiceScreen,
      },
      { initialUrl: "/sign-in", wrapper: titleWrapper(client) },
    );
    await screen.findByText("Sign in screen");
    await waitFor(() =>
      expect(mockApi.callsTo("GET", PROFILE)).toHaveLength(1),
    );
    expect(sheetTitle()).toBeNull();
  });

  it("closes with no dismissal when the account signs out", async () => {
    await launch();
    await screen.findByText(VISIBILITY_COPY.sheetTitle);
    await act(async () => setSession(null));
    await waitFor(() => expect(sheetTitle()).toBeNull());
    expect(mockApi.callsTo("PUT", PROMPT)).toEqual([]);
  });

  it("stays shut for an account that has chosen", async () => {
    await launch(() => ({ ...UNCHOSEN, visibilityChosen: true }));
    await screen.findByText("Home");
    await waitFor(() =>
      expect(mockApi.callsTo("GET", PROFILE)).toHaveLength(1),
    );
    expect(sheetTitle()).toBeNull();
  });
});
