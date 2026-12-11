import { AUTH_MESSAGES, AUTH_OUTCOME } from "@bestats/core/auth/messages";
import { SIGN_IN_ACTION_LABEL } from "@bestats/core/tracking/messages";
import { act, screen, userEvent } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import SignIn from "@/app/sign-in";
import { Text } from "@/ui/text";

/**
 * covers: prompts/react-compiler-expo-image.md, R5 (Sign in drops its busy
 * state after a success, a refusal and a thrown error, and shows the
 * unexpected error on a throw); spec 0005, AC-2 (a refusal names no field);
 * AGENTS.md section 11 (no false success, a failure shows visibly).
 */
jest.mock("@/lib/env", () => ({
  getPublicEnv: () => ({
    EXPO_PUBLIC_AUTH_EMAIL_DELIVERY: "off",
    EXPO_PUBLIC_API_BASE_URL: "http://localhost:3000",
  }),
}));

const mockClearNotice = jest.fn();
jest.mock("@/lib/session", () => ({
  useSession: () => ({
    session: null,
    notice: null,
    clearNotice: mockClearNotice,
  }),
}));

const mockSignIn = jest.fn();
jest.mock("@/lib/supabase", () => ({
  getSupabase: () => ({ auth: { signInWithPassword: mockSignIn } }),
}));

const EMAIL = "a@example.test";
const PASSWORD = "a long Passw0rd";

async function open() {
  await renderRouter(
    {
      "sign-in": SignIn,
      "sign-up": () => <Text>Sign up screen</Text>,
    },
    { initialUrl: "/sign-in" },
  );
}

function signInButton() {
  return screen.getByRole("button", { name: SIGN_IN_ACTION_LABEL });
}

async function fillAndSubmit() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Email"), EMAIL);
  await user.type(screen.getByLabelText("Password"), PASSWORD);
  await user.press(signInButton());
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("Sign in", () => {
  it("sends the typed address and password to Supabase and clears the notice", async () => {
    mockSignIn.mockResolvedValue({ data: {}, error: null });
    await open();
    await fillAndSubmit();
    expect(mockSignIn).toHaveBeenCalledWith({
      email: EMAIL,
      password: PASSWORD,
    });
    expect(mockClearNotice).toHaveBeenCalledTimes(1);
    expect(signInButton()).toBeEnabled();
  });

  it("locks the form while the request is out and unlocks it after", async () => {
    let settle: (value: unknown) => void = () => {};
    mockSignIn.mockReturnValue(
      new Promise((resolve) => {
        settle = resolve;
      }),
    );
    await open();
    await fillAndSubmit();
    expect(signInButton()).toBeDisabled();
    expect(screen.getByLabelText("Password")).toBeDisabled();

    await act(async () =>
      settle({ data: null, error: { code: "invalid_credentials" } }),
    );
    expect(signInButton()).toBeEnabled();
    expect(screen.getByLabelText("Password")).toBeEnabled();
  });

  it("shows a refusal once, marks no field, and lets you try again", async () => {
    mockSignIn.mockResolvedValue({
      data: null,
      error: { code: "invalid_credentials", status: 400 },
    });
    await open();
    await fillAndSubmit();
    expect(
      await screen.findAllByText(
        AUTH_MESSAGES[AUTH_OUTCOME.invalidCredentials],
      ),
    ).toHaveLength(1);
    expect(mockClearNotice).not.toHaveBeenCalled();
    expect(signInButton()).toBeEnabled();

    await userEvent.press(signInButton());
    expect(mockSignIn).toHaveBeenCalledTimes(2);
  });

  it("shows the unexpected error when the request throws, and unlocks", async () => {
    mockSignIn.mockRejectedValue(new Error("network down"));
    await open();
    await fillAndSubmit();
    expect(
      await screen.findByText(AUTH_MESSAGES[AUTH_OUTCOME.unexpected]),
    ).toBeOnTheScreen();
    expect(screen.queryByText("network down")).not.toBeOnTheScreen();
    expect(mockClearNotice).not.toHaveBeenCalled();
    expect(signInButton()).toBeEnabled();
  });

  it("refuses an invalid address before asking Supabase", async () => {
    await open();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Email"), "not an address");
    await user.type(screen.getByLabelText("Password"), PASSWORD);
    await user.press(signInButton());
    expect(
      await screen.findByText("Enter a valid email address."),
    ).toBeOnTheScreen();
    expect(mockSignIn).not.toHaveBeenCalled();
    expect(signInButton()).toBeEnabled();
  });
});
