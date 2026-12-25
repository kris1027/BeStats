import type { V1ListedPerson, V1PeoplePage } from "@bestats/core/api/v1/people";
import {
  BLOCK_COPY,
  BLOCK_QUESTIONS,
  FOLLOW_COPY,
} from "@bestats/core/people/follow";
import { REPORT_COPY, reportUsernameUrl } from "@bestats/core/people/report";
import type { QueryClient } from "@tanstack/react-query";
import {
  act,
  render,
  screen,
  userEvent,
  waitFor,
} from "@testing-library/react-native";
import * as Linking from "expo-linking";
import { renderRouter } from "expo-router/testing-library";
import { AccessibilityInfo, Alert } from "react-native";
import {
  BlockedScreen,
  FollowersScreen,
  FollowingScreen,
  FollowRequestsScreen,
} from "@/features/people/follow-lists";
import { followKeys, peopleKeys } from "@/features/people/people";
import { ProfileScreen } from "@/features/people/profile-screen";
import { ApiError } from "@/lib/api";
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

/** covers: spec 0047, AC-1 to AC-9, AC-11, AC-13 to AC-15, AC-19. */
const mockApi = createApiMock();
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  apiRequest: (...args: [string, unknown, Record<string, unknown>]) =>
    mockApi.handle(...args),
}));
jest.mock("@/lib/session", () => {
  const session = { user: { id: "user-a", email: "a@example.test" } };
  return { useSession: () => ({ session, loading: false }) };
});
jest.mock("expo-linking", () => ({
  ...jest.requireActual("expo-linking"),
  openURL: jest.fn(),
}));

const PERSON = "/api/v1/profiles/anna";
const BLOCK = `/api/v1/me/blocked/${ANNA_ID}`;
const UP_NEXT = annaLibraryPath("tv", "/up-next");
const MENU = BLOCK_COPY.menuSpoken("anna");
const REPORT = REPORT_COPY.action;
const ANNA_ROW: V1ListedPerson = { userId: ANNA_ID, username: "anna" };
const BOB: V1ListedPerson = {
  userId: "22222222-2222-4222-8222-222222222222",
  username: "bob",
};

let client: QueryClient;
let alert: jest.SpyInstance;
let announce: jest.SpyInstance;

const open = (url: string) =>
  renderRouter(
    {
      "users/[username]": ProfileScreen,
      "follow-requests": FollowRequestsScreen,
      followers: FollowersScreen,
      following: FollowingScreen,
      blocked: BlockedScreen,
      "sign-in": () => null,
    },
    { initialUrl: url, wrapper: titleWrapper(client) },
  );
const button = (name: string) => screen.findByRole("button", { name });
const press = async (name: string) => userEvent.press(await button(name));
const item = (name: string) => screen.findByRole("menuitem", { name });
const lookups = () => mockApi.callsTo("GET", PERSON).length;
const refuse =
  (...args: ConstructorParameters<typeof ApiError>) =>
  () => {
    throw new ApiError(...args);
  };
const missing = refuse(404, "not_found", BLOCK_COPY.notFound, "not_found");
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

/** Block from a profile's header, confirmed. */
async function blockFromProfile() {
  await press(MENU);
  await userEvent.press(await item(BLOCK_COPY.block));
  await answerQuestion(BLOCK_COPY.block);
}

function listPage(
  people: V1ListedPerson[],
  extra: Partial<V1PeoplePage> = {},
): V1PeoplePage {
  return {
    people,
    total: people.length,
    page: 1,
    pageSize: 50,
    nextPage: null,
    ...extra,
  };
}
const answerList = (name: string, people: V1ListedPerson[]) =>
  mockApi.on("GET", `/api/v1/me/${name}?page=1`, () => listPage(people));

beforeEach(() => {
  client = testQueryClient();
  mockApi.reset();
  mockApi.on("GET", PERSON, () => ANNA);
  mockApi.on("GET", UP_NEXT, () => profileLibrary("tv", "/up-next"));
  mockApi.on("PUT", BLOCK, () => ({ ok: true }));
  mockApi.on("DELETE", BLOCK, () => ({ ok: true }));
  alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  announce = jest
    .spyOn(AccessibilityInfo, "announceForAccessibility")
    .mockImplementation(() => {});
  jest.mocked(Linking.openURL).mockReset().mockResolvedValue(true);
});
afterEach(() => {
  alert.mockRestore();
  announce.mockRestore();
  client.clear();
});

describe("the menu on a profile · AC-1", () => {
  it.each([
    ["full", ANNA],
    ["limited", ANNA_PRIVATE],
  ])("holds Report and Block on the %s view", async (_, profile) => {
    mockApi.on("GET", PERSON, () => profile);
    await open("/users/anna");
    await press(MENU);
    expect(await item(REPORT)).toBeEnabled();
    expect(await item(BLOCK_COPY.block)).toBeEnabled();
  });

  it("holds Report alone on someone you blocked", async () => {
    mockApi.on("GET", PERSON, () => ANNA_BLOCKED);
    await open("/users/anna");
    await press(MENU);
    expect(await item(REPORT)).toBeEnabled();
    expect(screen.queryByRole("menuitem", { name: "Block" })).toBeNull();
  });

  it("is not on your own profile", async () => {
    mockApi.on("GET", PERSON, () => ({ ...ANNA, access: "self" }));
    mockApi.on("GET", "/api/v1/me/profile/summary", offline);
    await open("/users/anna");
    await screen.findByLabelText(/^anna, Public/);
    expect(screen.queryByRole("button", { name: MENU })).toBeNull();
  });

  it("is not on a page with nobody to show", async () => {
    mockApi.on("GET", PERSON, missing);
    await open("/users/anna");
    await screen.findByText("No one with that username");
    expect(screen.queryByRole("button", { name: MENU })).toBeNull();
  });
});

describe("blocking from the profile", () => {
  it("asks first, and Cancel sends nothing · AC-3", async () => {
    await open("/users/anna");
    await press(MENU);
    await userEvent.press(await item(BLOCK_COPY.block));
    const { title, body } = BLOCK_QUESTIONS.block("anna");
    expect(alert).toHaveBeenCalledWith(title, body, expect.any(Array));
    await answerQuestion(FOLLOW_COPY.cancel);
    expect(mockApi.callsTo("PUT", BLOCK)).toEqual([]);
  });

  it("shows the blocked view in place, with no lookup · AC-4, AC-6", async () => {
    const write = deferred<object>();
    mockApi.on("PUT", BLOCK, () => write.promise);
    await open("/users/anna");
    await screen.findByText("Nothing here yet");
    const reads = mockApi.callsTo("GET", UP_NEXT).length;
    await blockFromProfile();
    // Nothing moves before the answer, and only Block goes off (AC-15).
    expect(screen.queryByText("You blocked this person")).toBeNull();
    expect(await item(BLOCK_COPY.block)).toBeDisabled();
    expect(await item(REPORT)).toBeEnabled();
    expect(await button(FOLLOW_COPY.saving)).toBeDisabled();
    await act(async () => write.settle({ ok: true }));
    expect(
      await screen.findByText("You blocked this person"),
    ).toBeOnTheScreen();
    expect(await button("Unblock anna")).toBeEnabled();
    expect(lookups()).toBe(1);
    expect(mockApi.callsTo("GET", UP_NEXT)).toHaveLength(reads);
    expect(
      client.getQueriesData({ queryKey: peopleKeys.library(ANNA_ID) }),
    ).toEqual([]);
    expect(announce).toHaveBeenCalledWith("Blocked anna");
    expect(mockApi.callsTo("GET", "/api/v1/me/profile")).toEqual([]);
  });

  it("waits for the block when a library page is refused meanwhile · AC-4", async () => {
    const write = deferred<object>();
    const library = deferred<void>();
    mockApi.on("PUT", BLOCK, () => write.promise);
    mockApi.on("GET", UP_NEXT, async () => {
      await library.promise;
      return missing();
    });
    await open("/users/anna");
    await blockFromProfile();
    mockApi.on("GET", PERSON, refuse(429, "rate_limited", "Too many."));
    await act(async () => library.settle());
    await act(async () => {});
    expect(lookups()).toBe(1);
    await act(async () => write.settle({ ok: true }));
    expect(
      await screen.findByText("You blocked this person"),
    ).toBeOnTheScreen();
    expect(lookups()).toBe(1);
  });

  it("runs the held check when the block fails · AC-4", async () => {
    const write = deferred<void>();
    mockApi.on("PUT", BLOCK, async () => {
      await write.promise;
      return offline();
    });
    mockApi.on("GET", UP_NEXT, async () => {
      await library.promise;
      return missing();
    });
    const library = deferred<void>();
    await open("/users/anna");
    await blockFromProfile();
    await act(async () => library.settle());
    expect(lookups()).toBe(1);
    mockApi.on("GET", PERSON, () => ANNA_PRIVATE);
    await act(async () => write.settle());
    expect(
      await screen.findByText("This profile is private"),
    ).toBeOnTheScreen();
    expect(lookups()).toBe(2);
  });

  it("looks again, with no toast, when they can't be found · AC-7", async () => {
    mockApi.on("PUT", BLOCK, missing);
    await open("/users/anna");
    await button(MENU);
    mockApi.on("GET", PERSON, missing);
    await blockFromProfile();
    expect(
      await screen.findByText("No one with that username"),
    ).toBeOnTheScreen();
    expect(screen.queryByText(BLOCK_COPY.notFound)).toBeNull();
  });

  it("keeps the page and offers Retry when no answer came · AC-15", async () => {
    mockApi.on("PUT", BLOCK, offline);
    await open("/users/anna");
    await blockFromProfile();
    await button("Retry");
    expect(await button("Follow anna")).toBeEnabled();
    mockApi.on("PUT", BLOCK, () => ({ ok: true }));
    await press("Retry");
    expect(
      await screen.findByText("You blocked this person"),
    ).toBeOnTheScreen();
  });

  it("offers no Retry for the server's own refusal · AC-15", async () => {
    mockApi.on("PUT", BLOCK, refuse(500, "internal", "It broke."));
    await open("/users/anna");
    await blockFromProfile();
    expect(await screen.findByText("It broke.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
  });
});

describe("unblocking from the profile · AC-8, AC-9", () => {
  beforeEach(() => mockApi.on("GET", PERSON, () => ANNA_BLOCKED));

  it("asks, then shows the view that comes back", async () => {
    await open("/users/anna");
    await press("Unblock anna");
    const { title, body } = BLOCK_QUESTIONS.unblock("anna");
    expect(alert).toHaveBeenCalledWith(title, body, expect.any(Array));
    expect(mockApi.callsTo("DELETE", BLOCK)).toEqual([]);
    mockApi.on("GET", PERSON, () => ANNA_PRIVATE);
    await answerQuestion(BLOCK_COPY.unblock);
    expect(await button("Follow anna")).toBeEnabled();
    expect(screen.getByText("This profile is private")).toBeOnTheScreen();
    expect(lookups()).toBe(2);
    expect(announce).toHaveBeenCalledWith("Unblocked anna");
  });

  it("stands when the lookup after it meets the cap", async () => {
    await open("/users/anna");
    await button("Unblock anna");
    mockApi.on("GET", PERSON, refuse(429, "rate_limited", "Too many."));
    await press("Unblock anna");
    await answerQuestion(BLOCK_COPY.unblock);
    expect(
      await screen.findByText("Too many lookups. Try again in a while."),
    ).toBeOnTheScreen();
    expect(mockApi.callsTo("DELETE", BLOCK)).toHaveLength(1);
  });
});

describe("the menu on a row · AC-2", () => {
  it.each(["followers", "follow-requests"])("blocks from %s", async (name) => {
    const write = deferred<object>();
    answerList(name, [ANNA_ROW, BOB]);
    mockApi.on("PUT", BLOCK, () => write.promise);
    await open(`/${name}`);
    await press(MENU);
    await userEvent.press(await button(BLOCK_COPY.block));
    answerList(name, [BOB]);
    await answerQuestion(BLOCK_COPY.block);
    // Its other buttons go off, and the menu stays on (AC-15).
    expect(await button(MENU)).toBeEnabled();
    expect(
      await button(
        name === "followers" ? "Remove anna" : "Approve anna's request",
      ),
    ).toBeDisabled();
    expect(await button(BLOCK_COPY.block)).toBeDisabled();
    await act(async () => write.settle({ ok: true }));
    await waitFor(() => expect(screen.queryByText("anna")).toBeNull());
    expect(screen.getByText("bob")).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith("Blocked anna");
    expect(client.getQueryData(peopleKeys.profile("anna"))).toEqual(
      ANNA_BLOCKED,
    );
  });

  it("says who can't be found, and reloads · AC-7", async () => {
    answerList("followers", [ANNA_ROW]);
    mockApi.on("PUT", BLOCK, missing);
    await open("/followers");
    await press(MENU);
    await userEvent.press(await button(BLOCK_COPY.block));
    answerList("followers", []);
    await answerQuestion(BLOCK_COPY.block);
    expect(await screen.findByText(BLOCK_COPY.notFound)).toBeOnTheScreen();
    expect(
      await screen.findByText(FOLLOW_COPY.emptyFollowers),
    ).toBeOnTheScreen();
  });

  it("is not on the people you follow or asked", async () => {
    answerList("following", [ANNA_ROW]);
    answerList("sent-requests", [ANNA_ROW]);
    await open("/following");
    await button("Unfollow anna");
    expect(screen.queryByRole("button", { name: MENU })).toBeNull();
    await userEvent.press(screen.getByRole("tab", { name: "Requested" }));
    await button("Cancel your request to anna");
    expect(screen.queryByRole("button", { name: MENU })).toBeNull();
  });

  it("opens and closes on Android, naming the person", async () => {
    const { PersonMenu } = jest.requireActual<
      typeof import("@/features/people/native/person-menu.android")
    >("@/features/people/native/person-menu.android");
    const onPress = jest.fn();
    await render(
      <PersonMenu
        label={MENU}
        personId={ANNA_ID}
        items={[
          { id: "report", title: REPORT, onPress },
          { id: "block", title: "Block", disabled: true, onPress },
        ]}
      />,
    );
    expect(screen.queryByRole("menuitem")).toBeNull();
    await userEvent.press(screen.getByLabelText(MENU));
    expect(await item("Block")).toBeDisabled();
    await userEvent.press(await item(REPORT));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menuitem")).toBeNull();
  });
});

describe("the Blocked list · AC-8, AC-11", () => {
  it("unblocks after a question, and the row leaves", async () => {
    answerList("blocked", [ANNA_ROW, BOB]);
    await open("/blocked");
    await press("Unblock anna");
    expect(mockApi.callsTo("DELETE", BLOCK)).toEqual([]);
    answerList("blocked", [BOB]);
    await answerQuestion(BLOCK_COPY.unblock);
    await waitFor(() => expect(screen.queryByText("anna")).toBeNull());
    expect(screen.getByText("bob")).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith("Unblocked anna");
    expect(lookups()).toBe(0);
  });

  it("reads empty, and has no menu", async () => {
    answerList("blocked", []);
    await open("/blocked");
    expect(await screen.findByText(BLOCK_COPY.empty)).toBeOnTheScreen();
  });

  it("opens a profile that says the same", async () => {
    client.setQueryData(peopleKeys.profile("anna"), ANNA);
    mockApi.on("GET", PERSON, () => ANNA_BLOCKED);
    answerList("blocked", [ANNA_ROW]);
    await open("/blocked");
    await press("anna");
    expect(
      await screen.findByText("You blocked this person"),
    ).toBeOnTheScreen();
    expect(lookups()).toBe(1);
  });
});

it("reloads every list a block can change, and an unblock only its own · AC-5", async () => {
  const lists = [
    "following",
    "sent-requests",
    "follow-requests",
    "followers",
    "blocked",
  ] as const;
  const old = () =>
    lists.filter(
      (list) => client.getQueryState(followKeys.list(list))?.isInvalidated,
    );
  const fill = () => {
    for (const list of lists) {
      client.setQueryData(followKeys.list(list), {
        pages: [listPage([])],
        pageParams: [1],
      });
    }
  };
  fill();
  await open("/users/anna");
  await blockFromProfile();
  await waitFor(() => expect(old()).toEqual([...lists]));
  fill();
  await press("Unblock anna");
  await answerQuestion(BLOCK_COPY.unblock);
  await waitFor(() => expect(old()).toEqual(["blocked"]));
});

describe("reporting a username · AC-13, AC-14", () => {
  it("opens the email and claims nothing", async () => {
    await open("/users/anna");
    await press(MENU);
    await userEvent.press(await item(REPORT));
    await waitFor(() =>
      expect(Linking.openURL).toHaveBeenCalledWith(reportUsernameUrl(ANNA_ROW)),
    );
    expect(alert).not.toHaveBeenCalled();
  });

  it("gives the address when no app can open it", async () => {
    jest.mocked(Linking.openURL).mockRejectedValue(new Error("no handler"));
    answerList("followers", [ANNA_ROW]);
    await open("/followers");
    await press(MENU);
    await userEvent.press(await button(REPORT));
    const { title, body, dismiss } = REPORT_COPY.noMail("anna");
    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith(title, body, [{ text: dismiss }]),
    );
  });
});
