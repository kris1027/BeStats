import { fireEvent, screen } from "@testing-library/react-native";
import { Stack } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import type { PropsWithChildren } from "react";
import * as RootLayoutModule from "@/app/_layout";
import {
  ROUTE_ERROR_DESCRIPTION,
  ROUTE_ERROR_RETRY_LABEL,
  ROUTE_ERROR_TITLE,
} from "@/ui/route-error";
import { Text } from "@/ui/text";

/**
 * covers: scope M10 (prompts/route-error-boundaries.md, AC-1 to AC-4): the
 * root layout's screen error boundary catches a render error in any screen,
 * shows the app's error panel without the error's text, and Retry renders
 * the screen again; a screen under a nested layout inherits it.
 */
jest.mock("../global.css", () => ({}));
// expo-router's test helper swaps in its own Reanimated mock, which the
// launch animation cannot run on; this test is about the boundary, not it.
jest.mock("@/ui/launch-overlay", () => ({
  LaunchOverlay: ({ children }: PropsWithChildren) => children,
}));
jest.mock("@/lib/session", () => ({
  SessionProvider: ({ children }: PropsWithChildren) => children,
  useSession: () => ({ loading: false, notice: null, session: null }),
}));

/** Private looking text a thrown error might carry; it must never show. */
const SECRET = "secret@example.com token=abc";

/** A screen that throws until `healed` is set, as a fixed bug would stop. */
function makeFlakyScreen(label: string) {
  const state = { healed: false };
  function FlakyScreen() {
    if (!state.healed) throw new Error(SECRET);
    return <Text>{label}</Text>;
  }
  return { state, FlakyScreen };
}

/** The real root layout module, so its `unstable_settings` are read too. */
const ROOT = {
  default: RootLayoutModule.default,
  unstable_settings: RootLayoutModule.unstable_settings,
};

beforeEach(() => {
  // React logs every caught render error; the throw here is on purpose.
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

test("a crashing screen shows the error panel, never the error text, and Retry renders it again", async () => {
  const { state, FlakyScreen } = makeFlakyScreen("Sign in screen");
  await renderRouter(
    {
      _layout: ROOT,
      "(tabs)/index": () => <Text>Home screen</Text>,
      "sign-in": FlakyScreen,
    },
    { initialUrl: "/sign-in" },
  );

  expect(await screen.findByText(ROUTE_ERROR_TITLE)).toBeOnTheScreen();
  expect(screen.getByText(ROUTE_ERROR_DESCRIPTION)).toBeOnTheScreen();
  expect(screen.queryByText(SECRET, { exact: false })).toBeNull();
  expect(screen.queryByText("Sign in screen")).toBeNull();

  state.healed = true;
  await fireEvent.press(
    screen.getByRole("button", { name: ROUTE_ERROR_RETRY_LABEL }),
  );

  expect(await screen.findByText("Sign in screen")).toBeOnTheScreen();
  expect(screen.queryByText(ROUTE_ERROR_TITLE)).toBeNull();
});

test("a screen under a nested layout inherits the boundary", async () => {
  const { FlakyScreen } = makeFlakyScreen("Movie screen");
  await renderRouter(
    {
      _layout: ROOT,
      "(tabs)/_layout": () => <Stack />,
      "(tabs)/index": () => <Text>Home screen</Text>,
      "(tabs)/movies/[id]": FlakyScreen,
    },
    { initialUrl: "/movies/1" },
  );

  expect(await screen.findByText(ROUTE_ERROR_TITLE)).toBeOnTheScreen();
  expect(screen.queryByText(SECRET, { exact: false })).toBeNull();
});
