import {
  ACCOUNT_COPY,
  ACCOUNT_NOTICES,
  AUTH_MESSAGES,
  AUTH_OUTCOME,
  DELETE_ACCOUNT_COPY,
  USERNAME_UPDATED_MESSAGE,
  VISIBILITY_COPY,
} from "@bestats/core/auth/messages";
import type { QueryClient } from "@tanstack/react-query";
import {
  renderHook,
  screen,
  userEvent,
  waitFor,
} from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { AccessibilityInfo, BackHandler, Platform } from "react-native";
import SignUp from "@/app/sign-up";
import { AccountScreen } from "@/features/account/account-screen";
import { DeleteAccountScreen } from "@/features/account/delete-account-screen";
import {
  clearVisibilitySheetHolds,
  useVisibilityGateSignals,
} from "@/features/account/visibility-gate-signals";
import { peopleKeys } from "@/features/people/people";
import { ApiError } from "@/lib/api";
import { deferred } from "@/test-utils/deferred";
import { refuseOutdated, UPDATE_LINE } from "@/test-utils/outdated-app";
import { ANNA } from "@/test-utils/people-fixtures";
import {
  createApiMock,
  testQueryClient,
  titleWrapper,
} from "@/test-utils/title-harness";
import { NATIVE_COPY } from "@/ui/native/native-copy";
import { Text } from "@/ui/text";
import {
  ACCOUNT_SCREEN_OPTIONS,
  largeTitleScreenOptions,
} from "@/ui/theme/stack-options";

/**
 * covers: prompts/mobile-account-deletion.md at v0.0.105 decisions 5, 6 and 8; spec 0033,
 * AC-12 (delete behind typing DELETE, then signed out); spec 0035, Sign up on
 * mobile (availability, signUp, then the claim); AGENTS.md section 11 (a
 * failed delete keeps you signed in and says so); prompts/mobile-look-account.md at v0.0.105,
 * decision 7 (the large title, the signed-out panel under it).
 */
const mockApi = createApiMock();
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  apiRequest: (...args: [string, unknown, Record<string, unknown>]) =>
    mockApi.handle(...args),
}));

let mockSession: object | null = { user: { email: "a@example.test" } };
const mockEndLocalSession = jest.fn(async () => {});
const mockSignOut = jest.fn(async () => {});
jest.mock("@/lib/session", () => ({
  useSession: () => ({
    session: mockSession,
    loading: false,
    signOut: mockSignOut,
    endLocalSession: mockEndLocalSession,
    clearNotice: () => {},
  }),
}));

const mockRpc = jest.fn();
const mockSignUp = jest.fn();
jest.mock("@/lib/supabase", () => ({
  getSupabase: () => ({ rpc: mockRpc, auth: { signUp: mockSignUp } }),
}));

const PROFILE = "/api/v1/me/profile";
const DELETE = "/api/v1/me/account/delete";
const VISIBILITY = "/api/v1/me/profile/visibility";
const NAMED = {
  username: "tester_one",
  usernameChangeableAt: null,
  visibility: "private",
  visibilityChosen: false,
  visibilityPromptDismissed: false,
};

let client: QueryClient;

async function open(url: string) {
  await renderRouter(
    {
      account: () => {
        const { useLocalSearchParams } = jest.requireActual("expo-router");
        const { notice } = useLocalSearchParams();
        return (
          <>
            <Text>Account screen</Text>
            {notice ? <Text>{`notice: ${notice}`}</Text> : null}
          </>
        );
      },
      "sign-up": SignUp,
      "sign-in": () => <Text>Sign in screen</Text>,
    },
    { initialUrl: url, wrapper: titleWrapper(client) },
  );
}

async function openAccount(url = "/account") {
  await renderRouter(
    {
      account: () => {
        const { useLocalSearchParams } = jest.requireActual("expo-router");
        const { notice } = useLocalSearchParams();
        return <AccountScreen notice={notice} />;
      },
      "account/delete": DeleteAccountScreen,
      "sign-in": () => <Text>Sign in screen</Text>,
      "sign-up": () => <Text>Sign up screen</Text>,
    },
    { initialUrl: url, wrapper: titleWrapper(client) },
  );
}

beforeEach(() => {
  client = testQueryClient();
  mockApi.reset();
  mockSession = { user: { email: "a@example.test" } };
  jest.clearAllMocks();
});

describe("Account tab", () => {
  it("takes the translucent large title the other tab roots use", () => {
    expect(ACCOUNT_SCREEN_OPTIONS).toMatchObject({
      title: "Account",
      headerLargeTitle: true,
      headerTransparent: true,
    });
  });

  it("keeps the header opaque on Android, so the first line is not hidden", () => {
    const os = jest.replaceProperty(Platform, "OS", "android");
    expect(largeTitleScreenOptions("Account").headerTransparent).toBe(false);
    os.restore();
  });

  it("shows the signed-out panel with About under it", async () => {
    mockSession = null;
    await openAccount();
    expect(screen.getByText(ACCOUNT_COPY.signedOutTitle)).toBeOnTheScreen();
    expect(screen.getByText(ACCOUNT_COPY.signedOutTrack)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "About" })).toBeOnTheScreen();
  });

  it("offers Sign in and Create account signed out, with no private request", async () => {
    mockSession = null;
    await openAccount();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeOnTheScreen();
    await userEvent.press(
      screen.getByRole("button", { name: "Create an account" }),
    );
    expect(await screen.findByText("Sign up screen")).toBeOnTheScreen();
    expect(mockApi.calls).toEqual([]);
  });

  it("shows the username, the email and the lock line from the server", async () => {
    mockApi.on("GET", PROFILE, () => ({
      username: "tester_one",
      usernameChangeableAt: "2026-11-25T12:00:00Z",
    }));
    await openAccount();
    // The name in bold with the email on its own line under it (decision 5).
    expect(await screen.findByText("tester_one")).toBeOnTheScreen();
    expect(screen.getByText("a@example.test")).toBeOnTheScreen();
    expect(screen.getByText(/You can change it again on/)).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Save username" }),
    ).toBeDisabled();
  });

  it("saves a username and says so only after the server answers", async () => {
    mockApi.on("GET", PROFILE, () => ({
      username: "tester_one",
      usernameChangeableAt: null,
    }));
    mockApi.on("PUT", PROFILE, () => ({ ok: true, changed: true }));
    await openAccount();
    const field = await screen.findByLabelText("Username");
    await userEvent.clear(field);
    await userEvent.type(field, "tester_two");
    await userEvent.press(
      screen.getByRole("button", { name: "Save username" }),
    );
    expect(await screen.findByText(USERNAME_UPDATED_MESSAGE)).toBeOnTheScreen();
    expect(mockApi.callsTo("PUT", PROFILE)[0]?.body).toEqual({
      username: "tester_two",
    });
  });

  it("shows the server's refusal for a taken name", async () => {
    mockApi.on("GET", PROFILE, () => ({
      username: "tester_one",
      usernameChangeableAt: null,
    }));
    mockApi.on("PUT", PROFILE, () => {
      throw new ApiError(
        409,
        "conflict",
        AUTH_MESSAGES[AUTH_OUTCOME.usernameTaken],
        "username_taken",
      );
    });
    await openAccount();
    const field = await screen.findByLabelText("Username");
    await userEvent.clear(field);
    await userEvent.type(field, "someone_else");
    await userEvent.press(
      screen.getByRole("button", { name: "Save username" }),
    );
    expect(
      await screen.findByText(AUTH_MESSAGES[AUTH_OUTCOME.usernameTaken]),
    ).toBeOnTheScreen();
  });

  it("asks for a username first, with the taken notice after sign up", async () => {
    mockApi.on("GET", PROFILE, () => ({
      username: null,
      usernameChangeableAt: null,
    }));
    await openAccount("/account?notice=username-taken");
    expect(
      await screen.findByText(ACCOUNT_NOTICES["username-taken"]),
    ).toBeOnTheScreen();
    expect(
      screen.getByText("Choose a username. You can change it once a week."),
    ).toBeOnTheScreen();
  });

  it("shows a failed profile read with Retry, never an unclaimed name", async () => {
    mockApi.on("GET", PROFILE, () => {
      throw new ApiError(500, "internal", "Something went wrong.");
    });
    await openAccount();
    expect(
      await screen.findByText("We couldn't load your account"),
    ).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Retry" })).toBeOnTheScreen();
    expect(screen.queryByText(/Choose a username/)).toBeNull();
  });
});

/** covers: spec 0043, AC-7, AC-8 */
describe("Profile visibility on Account", () => {
  const tab = (name: string) => screen.getByRole("tab", { name });

  it("is hidden while there is no username", async () => {
    mockApi.on("GET", PROFILE, () => ({ ...NAMED, username: null }));
    await openAccount();
    expect(
      await screen.findByText(ACCOUNT_COPY.chooseUsername),
    ).toBeOnTheScreen();
    expect(screen.queryByText(VISIBILITY_COPY.sectionTitle)).toBeNull();
  });

  it("shows the saved value on the segmented control, with the footer", async () => {
    mockApi.on("GET", PROFILE, () => ({
      ...NAMED,
      visibility: "public",
      visibilityChosen: true,
    }));
    await openAccount();
    expect(
      await screen.findByRole("tab", { name: "Public" }),
    ).toBeOnTheScreen();
    expect(tab("Public")).toBeSelected();
    expect(tab("Private")).not.toBeSelected();
    for (const line of [
      VISIBILITY_COPY.publicHint,
      VISIBILITY_COPY.privateHint,
      VISIBILITY_COPY.never,
      VISIBILITY_COPY.switchRules,
    ]) {
      expect(screen.getByText(line)).toBeOnTheScreen();
    }
  });

  it("saves a switch once, then shows the value the server confirmed", async () => {
    let saved = "public";
    mockApi.on("GET", PROFILE, () => ({
      ...NAMED,
      visibility: saved,
      visibilityChosen: true,
    }));
    const write = deferred<object>();
    mockApi.on("PUT", VISIBILITY, async (body) => {
      await write.promise;
      saved = (body as { visibility: string }).visibility;
      return { ok: true, visibility: saved };
    });
    // Your own profile page, opened earlier (spec 0044, AC-5).
    client.setQueryData(peopleKeys.profile("anna"), {
      ...ANNA,
      access: "self",
    });
    await openAccount();
    await screen.findByRole("tab", { name: "Public" });
    await userEvent.press(tab("Private"));
    // A second tap while the first save runs sends nothing.
    await userEvent.press(tab("Public"));
    expect(mockApi.callsTo("PUT", VISIBILITY)).toEqual([
      { method: "PUT", path: VISIBILITY, body: { visibility: "private" } },
    ]);
    write.settle({});
    await waitFor(() => expect(tab("Private")).toBeSelected());
    expect(mockApi.callsTo("GET", PROFILE).length).toBeGreaterThan(1);
    expect(client.getQueryData(peopleKeys.profile("anna"))).toMatchObject({
      visibility: "private",
    });
  });

  it("falls back to the server's value and adds the error under the footer", async () => {
    mockApi.on("GET", PROFILE, () => ({
      ...NAMED,
      visibility: "public",
      visibilityChosen: true,
    }));
    mockApi.on("PUT", VISIBILITY, () => {
      throw new ApiError(500, "internal", "Something went wrong.");
    });
    await openAccount();
    await screen.findByRole("tab", { name: "Public" });
    await userEvent.press(tab("Private"));
    expect(await screen.findByText("Something went wrong.")).toBeOnTheScreen();
    expect(tab("Public")).toBeSelected();
    expect(screen.getByText(VISIBILITY_COPY.switchRules)).toBeOnTheScreen();
  });

  it("offers two equal buttons until a choice is saved", async () => {
    let chosen = false;
    mockApi.on("GET", PROFILE, () => ({
      ...NAMED,
      visibility: chosen ? "public" : "private",
      visibilityChosen: chosen,
    }));
    const write = deferred<object>();
    mockApi.on("PUT", VISIBILITY, async () => {
      await write.promise;
      chosen = true;
      return { ok: true, visibility: "public" };
    });
    await openAccount();
    expect(
      await screen.findByText(VISIBILITY_COPY.notChosen),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("tab")).toBeNull();
    await userEvent.press(
      screen.getByRole("button", { name: VISIBILITY_COPY.makePublic }),
    );
    expect(
      screen.getByRole("button", { name: VISIBILITY_COPY.saving }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: VISIBILITY_COPY.keepPrivate }),
    ).toBeDisabled();
    write.settle({});
    expect(
      await screen.findByRole("tab", { name: "Public" }),
    ).toBeOnTheScreen();
    expect(tab("Public")).toBeSelected();
    expect(screen.queryByText(VISIBILITY_COPY.notChosen)).toBeNull();
  });

  it("says a missing username plainly", async () => {
    mockApi.on("GET", PROFILE, () => NAMED);
    mockApi.on("PUT", VISIBILITY, () => {
      throw new ApiError(
        409,
        "conflict",
        AUTH_MESSAGES[AUTH_OUTCOME.usernameRequired],
        "username_required",
      );
    });
    await openAccount();
    await userEvent.press(
      await screen.findByRole("button", { name: VISIBILITY_COPY.keepPrivate }),
    );
    expect(
      await screen.findByText("Choose a username first."),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: VISIBILITY_COPY.keepPrivate }),
    ).toBeEnabled();
  });

  // covers: spec 0043, AC-7 (the first choice is announced, since the
  // buttons it came from are replaced by the segmented control)
  it("announces the first choice once the server confirms it", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    let chosen = false;
    mockApi.on("GET", PROFILE, () => ({
      ...NAMED,
      visibility: chosen ? "public" : "private",
      visibilityChosen: chosen,
    }));
    mockApi.on("PUT", VISIBILITY, () => {
      chosen = true;
      return { ok: true, visibility: "public" };
    });
    await openAccount();
    await userEvent.press(
      await screen.findByRole("button", { name: VISIBILITY_COPY.makePublic }),
    );
    await screen.findByRole("tab", { name: "Public" });
    expect(announce).toHaveBeenCalledWith(
      `${VISIBILITY_COPY.sectionTitle}: ${VISIBILITY_COPY.publicLabel}`,
    );
  });

  // covers: spec 0043, AC-8 (a later switch needs no announcement: the
  // control the screen reader is on already shows it)
  it("announces nothing for a later switch", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    let saved = "public";
    mockApi.on("GET", PROFILE, () => ({
      ...NAMED,
      visibility: saved,
      visibilityChosen: true,
    }));
    mockApi.on("PUT", VISIBILITY, () => {
      saved = "private";
      return { ok: true, visibility: "private" };
    });
    await openAccount();
    await userEvent.press(await screen.findByRole("tab", { name: "Private" }));
    await waitFor(() => expect(tab("Private")).toBeSelected());
    expect(announce).not.toHaveBeenCalled();
  });

  // covers: spec 0043, AC-8 (never a value the server did not confirm)
  it("keeps the confirmed value while a switch saves", async () => {
    mockApi.on("GET", PROFILE, () => ({
      ...NAMED,
      visibility: "public",
      visibilityChosen: true,
    }));
    const write = deferred<object>();
    mockApi.on("PUT", VISIBILITY, async () => {
      await write.promise;
      throw new ApiError(0, "network", "No connection.");
    });
    await openAccount();
    await userEvent.press(await screen.findByRole("tab", { name: "Private" }));
    expect(mockApi.callsTo("PUT", VISIBILITY)).toHaveLength(1);
    // While the save runs the tap is not drawn as the selection.
    expect(tab("Public")).toBeSelected();
    expect(tab("Private")).not.toBeSelected();
    write.settle({});
    expect(await screen.findByText("No connection.")).toBeOnTheScreen();
    expect(tab("Public")).toBeSelected();
    expect(tab("Private")).not.toBeSelected();
  });

  it("shows sign up's failed save notice only while no choice is made", async () => {
    mockApi.on("GET", PROFILE, () => NAMED);
    await openAccount("/account?notice=visibility-not-saved");
    expect(
      await screen.findByText(ACCOUNT_NOTICES["visibility-not-saved"]),
    ).toBeOnTheScreen();
  });

  it("drops that notice once a choice exists", async () => {
    mockApi.on("GET", PROFILE, () => ({
      ...NAMED,
      visibilityChosen: true,
    }));
    await openAccount("/account?notice=visibility-not-saved");
    await screen.findByRole("tab", { name: "Public" });
    expect(
      screen.queryByText(ACCOUNT_NOTICES["visibility-not-saved"]),
    ).toBeNull();
  });
});

describe("Delete account", () => {
  /** Taps Delete, then confirms in the system's dialog. */
  async function confirmDelete() {
    await userEvent.press(
      screen.getByRole("button", { name: DELETE_ACCOUNT_COPY.button }),
    );
    // The dialog's own Delete is the second button with that name.
    expect(
      screen.getByText(NATIVE_COPY.deleteAccountQuestion),
    ).toBeOnTheScreen();
    const [, inDialog] = screen.getAllByRole("button", {
      name: DELETE_ACCOUNT_COPY.button,
    });
    if (!inDialog) throw new Error("the dialog did not open");
    await userEvent.press(inDialog);
  }

  it("asks once more and writes nothing when the dialog is cancelled", async () => {
    mockApi.on("POST", DELETE, () => null);
    await openAccount("/account/delete");
    await userEvent.type(
      screen.getByLabelText(DELETE_ACCOUNT_COPY.confirmLabel),
      "DELETE",
    );
    await userEvent.press(
      screen.getByRole("button", { name: DELETE_ACCOUNT_COPY.button }),
    );
    // The warning shows twice now: on the screen and in the dialog.
    expect(screen.getAllByText(DELETE_ACCOUNT_COPY.warning)).toHaveLength(2);
    await userEvent.press(
      screen.getByRole("button", { name: NATIVE_COPY.cancel }),
    );
    expect(screen.queryByText(NATIVE_COPY.deleteAccountQuestion)).toBeNull();
    expect(mockApi.callsTo("POST", DELETE)).toHaveLength(0);
  });

  it("stays disabled until the field holds exactly DELETE", async () => {
    await openAccount("/account/delete");
    const button = screen.getByRole("button", {
      name: DELETE_ACCOUNT_COPY.button,
    });
    const field = screen.getByLabelText(DELETE_ACCOUNT_COPY.confirmLabel);
    await userEvent.type(field, "delete");
    expect(button).toBeDisabled();
    await userEvent.clear(field);
    await userEvent.type(field, "DELETE");
    expect(button).toBeEnabled();
  });

  it("deletes, ends the session on this phone and says so", async () => {
    mockApi.on("POST", DELETE, () => null);
    await openAccount("/account/delete");
    await userEvent.type(
      screen.getByLabelText(DELETE_ACCOUNT_COPY.confirmLabel),
      "DELETE",
    );
    await confirmDelete();
    expect(
      await screen.findByText(DELETE_ACCOUNT_COPY.deleted),
    ).toBeOnTheScreen();
    expect(mockApi.callsTo("POST", DELETE)[0]?.body).toEqual({
      confirm: "DELETE",
    });
    expect(mockEndLocalSession).toHaveBeenCalledTimes(1);
  });

  it("swallows Android's hardware Back while the delete runs", async () => {
    const listeners: (() => boolean)[] = [];
    const spy = jest
      .spyOn(BackHandler, "addEventListener")
      .mockImplementation((_event, handler) => {
        listeners.push(handler as () => boolean);
        return { remove: () => {} };
      });
    let finish: (value: null) => void = () => {};
    mockApi.on(
      "POST",
      DELETE,
      () => new Promise<null>((resolve) => (finish = resolve)),
    );
    await openAccount("/account/delete");
    await userEvent.type(
      screen.getByLabelText(DELETE_ACCOUNT_COPY.confirmLabel),
      "DELETE",
    );
    const before = listeners.length;
    await confirmDelete();
    // Android asks the newest listener first and stops at the first `true`,
    // so the screen's own handler, added once busy, must claim the press
    // before the navigator's.
    await waitFor(() => expect(listeners.length).toBeGreaterThan(before));
    expect(listeners.at(-1)?.()).toBe(true);
    finish(null);
    expect(
      await screen.findByText(DELETE_ACCOUNT_COPY.deleted),
    ).toBeOnTheScreen();
    spy.mockRestore();
  });

  // covers: spec 0048, AC-8
  it("asks for an update when the app is too old to delete", async () => {
    mockApi.on("POST", DELETE, refuseOutdated);
    await openAccount("/account/delete");
    await userEvent.type(
      screen.getByLabelText(DELETE_ACCOUNT_COPY.confirmLabel),
      "DELETE",
    );
    await confirmDelete();
    expect(await screen.findByText(UPDATE_LINE)).toBeOnTheScreen();
    expect(screen.queryByText(DELETE_ACCOUNT_COPY.failed)).toBeNull();
    expect(mockEndLocalSession).not.toHaveBeenCalled();
  });

  it("keeps you signed in and says the account is still there on failure", async () => {
    mockApi.on("POST", DELETE, () => {
      throw new ApiError(500, "internal", "nope");
    });
    await openAccount("/account/delete");
    await userEvent.type(
      screen.getByLabelText(DELETE_ACCOUNT_COPY.confirmLabel),
      "DELETE",
    );
    await confirmDelete();
    expect(
      await screen.findByText(DELETE_ACCOUNT_COPY.failed),
    ).toBeOnTheScreen();
    expect(mockEndLocalSession).not.toHaveBeenCalled();
  });
});

describe("Sign up", () => {
  async function fill() {
    await userEvent.type(screen.getByLabelText("Username"), "new_user");
    await userEvent.type(screen.getByLabelText("Email"), "new@example.test");
    await userEvent.type(screen.getByLabelText("Password"), "a-long-Passw0rd");
    await userEvent.press(
      screen.getByRole("button", { name: "Create account" }),
    );
  }

  it("stops before creating the account when the name is taken", async () => {
    mockRpc.mockResolvedValue({ data: false, error: null });
    await open("/sign-up");
    await fill();
    expect(
      await screen.findByText(AUTH_MESSAGES[AUTH_OUTCOME.usernameTaken]),
    ).toBeOnTheScreen();
    expect(mockSignUp).not.toHaveBeenCalled();
  });

  it("never reads a failed availability check as available", async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: "down" } });
    await open("/sign-up");
    await fill();
    expect(
      await screen.findByText(AUTH_MESSAGES[AUTH_OUTCOME.signUpUnavailable]),
    ).toBeOnTheScreen();
    expect(mockSignUp).not.toHaveBeenCalled();
  });

  it("creates the account, then claims the name through the API", async () => {
    mockRpc.mockResolvedValue({ data: true, error: null });
    mockSignUp.mockResolvedValue({
      data: {
        session: { access_token: "t", user: { id: "new-user" } },
        user: { identities: [{}] },
      },
      error: null,
    });
    mockApi.on("PUT", PROFILE, () => ({ ok: true, changed: true }));
    await open("/sign-up");
    await fill();
    await waitFor(() =>
      expect(mockApi.callsTo("PUT", PROFILE)[0]?.body).toEqual({
        username: "new_user",
      }),
    );
    expect(mockSignUp).toHaveBeenCalledWith({
      email: "new@example.test",
      password: "a-long-Passw0rd",
    });
  });

  /** covers: spec 0043, AC-1, AC-2 */
  describe("Profile visibility", () => {
    const SESSION = {
      data: {
        session: { access_token: "t", user: { id: "new-user" } },
        user: { identities: [{}] },
      },
      error: null,
    };
    beforeEach(() => {
      mockRpc.mockResolvedValue({ data: true, error: null });
      mockSignUp.mockResolvedValue(SESSION);
    });

    it("opens with Public picked and says what each choice shows", async () => {
      await open("/sign-up");
      expect(
        screen.getByRole("header", { name: VISIBILITY_COPY.sectionTitle }),
      ).toBeOnTheScreen();
      expect(screen.getByRole("tab", { name: "Public" })).toBeSelected();
      expect(
        screen.getByText(
          `${VISIBILITY_COPY.publicHint} ${VISIBILITY_COPY.never}`,
        ),
      ).toBeOnTheScreen();
      await userEvent.press(screen.getByRole("tab", { name: "Private" }));
      expect(
        screen.getByText(
          `${VISIBILITY_COPY.privateHint} ${VISIBILITY_COPY.never}`,
        ),
      ).toBeOnTheScreen();
    });

    it("claims the name, then saves the choice, then reloads the profile", async () => {
      const order: string[] = [];
      mockApi.on("PUT", PROFILE, () => {
        order.push("claim");
        return { ok: true, changed: true };
      });
      mockApi.on("PUT", VISIBILITY, () => {
        order.push(
          `visibility ${client.getQueryState(["me", "profile"])?.isInvalidated ?? "unread"}`,
        );
        return { ok: true, visibility: "public" };
      });
      await open("/sign-up");
      await fill();
      expect(await screen.findByText("Account screen")).toBeOnTheScreen();
      expect(order).toEqual(["claim", "visibility unread"]);
      expect(mockApi.callsTo("PUT", VISIBILITY)[0]?.body).toEqual({
        visibility: "public",
      });
      expect(screen.queryByText(/notice:/)).toBeNull();
    });

    it("sends Private when it was picked", async () => {
      mockApi.on("PUT", PROFILE, () => ({ ok: true, changed: true }));
      mockApi.on("PUT", VISIBILITY, () => ({
        ok: true,
        visibility: "private",
      }));
      await open("/sign-up");
      await userEvent.press(screen.getByRole("tab", { name: "Private" }));
      await fill();
      await screen.findByText("Account screen");
      expect(mockApi.callsTo("PUT", VISIBILITY)[0]?.body).toEqual({
        visibility: "private",
      });
    });

    it("keeps the account when the choice fails, and Account says so", async () => {
      mockApi.on("PUT", PROFILE, () => ({ ok: true, changed: true }));
      mockApi.on("PUT", VISIBILITY, () => {
        throw new ApiError(0, "network", "No connection.");
      });
      await open("/sign-up");
      await fill();
      expect(
        await screen.findByText("notice: visibility-not-saved"),
      ).toBeOnTheScreen();
      expect(mockApi.callsTo("PUT", VISIBILITY)).toHaveLength(1);
    });

    // covers: spec 0043, AC-2 (the gate stays shut while sign up runs, and
    // for the rest of the session after a failed save)
    it("holds the sheet while it runs, and for the session after a failed save", async () => {
      clearVisibilitySheetHolds();
      const signals = await renderHook(() => useVisibilityGateSignals());
      const claim = deferred<object>();
      mockApi.on("PUT", PROFILE, async () => {
        await claim.promise;
        return { ok: true, changed: true };
      });
      mockApi.on("PUT", VISIBILITY, () => {
        throw new ApiError(500, "internal", "Something went wrong.");
      });
      await open("/sign-up");
      await fill();
      await waitFor(() =>
        expect(signals.result.current.signUpRunning).toBe(true),
      );
      claim.settle({});
      await screen.findByText("notice: visibility-not-saved");
      expect(signals.result.current.signUpRunning).toBe(false);
      expect(signals.result.current.held.has("new-user")).toBe(true);
    });

    it("leaves the sheet free once the choice is saved", async () => {
      clearVisibilitySheetHolds();
      const signals = await renderHook(() => useVisibilityGateSignals());
      mockApi.on("PUT", PROFILE, () => ({ ok: true, changed: true }));
      mockApi.on("PUT", VISIBILITY, () => ({ ok: true, visibility: "public" }));
      await open("/sign-up");
      await fill();
      await screen.findByText("Account screen");
      expect(signals.result.current.signUpRunning).toBe(false);
      expect(signals.result.current.held.has("new-user")).toBe(false);
    });

    it("skips the choice when the name was taken in between", async () => {
      mockApi.on("PUT", PROFILE, () => {
        throw new ApiError(409, "conflict", "That username is taken.");
      });
      await open("/sign-up");
      await fill();
      expect(
        await screen.findByText("notice: username-taken"),
      ).toBeOnTheScreen();
      expect(mockApi.callsTo("PUT", VISIBILITY)).toEqual([]);
    });
  });

  it("reloads a profile read that landed before the claim", async () => {
    mockRpc.mockResolvedValue({ data: true, error: null });
    mockSignUp.mockResolvedValue({
      data: {
        session: { access_token: "t", user: { id: "new-user" } },
        user: { identities: [{}] },
      },
      error: null,
    });
    mockApi.on("PUT", PROFILE, () => ({ ok: true, changed: true }));
    client.setQueryData(["me", "profile"], {
      username: null,
      usernameChangeableAt: null,
    });
    await open("/sign-up");
    await fill();
    await waitFor(() =>
      expect(client.getQueryState(["me", "profile"])?.isInvalidated).toBe(true),
    );
  });

  // covers: prompts/react-compiler-expo-image.md, R5 (a refusal that returns
  // early inside `whileBusy` still unlocks the form).
  it("unlocks the form after a refusal so you can pick another name", async () => {
    mockRpc.mockResolvedValue({ data: false, error: null });
    await open("/sign-up");
    await fill();
    await screen.findByText(AUTH_MESSAGES[AUTH_OUTCOME.usernameTaken]);
    expect(
      screen.getByRole("button", { name: "Create account" }),
    ).toBeEnabled();
    expect(screen.getByLabelText("Username")).toBeEnabled();
  });

  // covers: prompts/react-compiler-expo-image.md, R5 (a throw shows the
  // unexpected error and drops the busy state).
  it("shows the unexpected error when sign up throws, claims no name, and unlocks", async () => {
    mockRpc.mockResolvedValue({ data: true, error: null });
    mockSignUp.mockRejectedValue(new Error("network down"));
    await open("/sign-up");
    await fill();
    expect(
      await screen.findByText(AUTH_MESSAGES[AUTH_OUTCOME.unexpected]),
    ).toBeOnTheScreen();
    expect(mockApi.callsTo("PUT", PROFILE)).toEqual([]);
    expect(
      screen.getByRole("button", { name: "Create account" }),
    ).toBeEnabled();
  });

  it("offers Sign in instead for an address that already has an account", async () => {
    mockRpc.mockResolvedValue({ data: true, error: null });
    mockSignUp.mockResolvedValue({
      data: { session: null, user: null },
      error: { code: "user_already_exists", status: 422 },
    });
    await open("/sign-up");
    await fill();
    expect(
      await screen.findByText(AUTH_MESSAGES[AUTH_OUTCOME.alreadyRegistered]),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Sign in instead" }),
    ).toBeOnTheScreen();
    expect(mockApi.callsTo("PUT", PROFILE)).toEqual([]);
  });
});
