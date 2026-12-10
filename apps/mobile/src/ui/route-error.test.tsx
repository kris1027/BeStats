import { act, fireEvent, screen } from "@testing-library/react-native";
import { router, Stack } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import type { PropsWithChildren } from "react";
import * as RootLayoutModule from "@/app/_layout";
import {
  ROUTE_ERROR_DESCRIPTION,
  ROUTE_ERROR_RETRY_LABEL,
  ROUTE_ERROR_TITLE,
  RouteErrorState,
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

test("a nested layout with its own unstable_settings still inherits the boundary", async () => {
  // covers: AC-4. The real tab stack exports anchors in `unstable_settings`;
  // naming no `screenErrorBoundary` there must not drop the root's.
  const { FlakyScreen } = makeFlakyScreen("Movie screen");
  await renderRouter(
    {
      _layout: ROOT,
      "(tabs)/_layout": {
        default: () => <Stack />,
        unstable_settings: { anchor: "index" },
      },
      "(tabs)/index": () => <Text>Home screen</Text>,
      "(tabs)/movies/[id]": FlakyScreen,
    },
    { initialUrl: "/movies/1" },
  );

  expect(await screen.findByText(ROUTE_ERROR_TITLE)).toBeOnTheScreen();
  expect(screen.queryByText(SECRET, { exact: false })).toBeNull();
});

test("the panel is announced as an alert and Retry is a named button", async () => {
  // covers: AC-1 (R4): a crash is never silent to a screen reader.
  const { FlakyScreen } = makeFlakyScreen("Sign in screen");
  await renderRouter(
    {
      _layout: ROOT,
      "(tabs)/index": () => <Text>Home screen</Text>,
      "sign-in": FlakyScreen,
    },
    { initialUrl: "/sign-in" },
  );

  // A plain View with the alert role is not an accessibility element, so
  // `getByRole("alert")` cannot see it; the role sits on the wrapper.
  expect(await screen.findByTestId("state-panel")).toHaveProp(
    "accessibilityRole",
    "alert",
  );
  expect(
    screen.getByRole("button", { name: ROUTE_ERROR_RETRY_LABEL }),
  ).toBeOnTheScreen();
});

test("Retry on a screen that still throws shows the panel again, never a blank screen", async () => {
  // covers: AC-2, AC-3: a crash that repeats stays on the app's panel.
  const { FlakyScreen } = makeFlakyScreen("Sign in screen");
  await renderRouter(
    {
      _layout: ROOT,
      "(tabs)/index": () => <Text>Home screen</Text>,
      "sign-in": FlakyScreen,
    },
    { initialUrl: "/sign-in" },
  );
  await screen.findByText(ROUTE_ERROR_TITLE);

  await fireEvent.press(
    screen.getByRole("button", { name: ROUTE_ERROR_RETRY_LABEL }),
  );

  expect(await screen.findByText(ROUTE_ERROR_TITLE)).toBeOnTheScreen();
  expect(screen.queryByText(SECRET, { exact: false })).toBeNull();
  expect(screen.queryByText("Sign in screen")).toBeNull();
});

test("a crash in one screen leaves the other routes working", async () => {
  // covers: AC-1: the boundary replaces one screen, never the navigator.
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
  await screen.findByText(ROUTE_ERROR_TITLE);

  await act(() => router.navigate("/"));

  expect(await screen.findByText("Home screen")).toBeOnTheScreen();
});

test("RouteErrorState never shows the error it gets and Retry calls retry once", async () => {
  // covers: AC-2, AC-3: the panel's own contract, apart from the router.
  const retry = jest.fn(async () => {});
  await renderRouter(
    {
      index: () => <RouteErrorState error={new Error(SECRET)} retry={retry} />,
    },
    { initialUrl: "/" },
  );

  expect(await screen.findByText(ROUTE_ERROR_TITLE)).toBeOnTheScreen();
  expect(screen.getByText(ROUTE_ERROR_DESCRIPTION)).toBeOnTheScreen();
  expect(screen.queryByText(SECRET, { exact: false })).toBeNull();

  await fireEvent.press(
    screen.getByRole("button", { name: ROUTE_ERROR_RETRY_LABEL }),
  );

  expect(retry).toHaveBeenCalledTimes(1);
});
