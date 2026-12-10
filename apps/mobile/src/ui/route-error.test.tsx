import { RETRY_ACTION_LABEL } from "@bestats/core/tracking/messages";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { router } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import type { PropsWithChildren, ReactElement } from "react";
import * as RootLayoutModule from "@/app/_layout";
import * as TabsLayoutModule from "@/app/(tabs)/_layout";
import * as TabStackLayoutModule from "@/app/(tabs)/(index,search,library,account)/_layout";
import {
  ROUTE_ERROR_DESCRIPTION,
  ROUTE_ERROR_TITLE,
  RouteErrorState,
} from "@/ui/route-error";
import { Text } from "@/ui/text";

/**
 * covers: scope M10 (prompts/route-error-boundaries.md, AC-1 to AC-4): the
 * root layout's screen error boundary catches a render error in any screen,
 * shows the app's error panel without the error's text, and Retry renders
 * the screen again; a screen under the real tab layouts inherits it.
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

/** The shared tab stack folder, as the app's routes name it. */
const TAB_STACK = "(tabs)/(index,search,library,account)";

/** A screen that throws until `healed` is set, as a fixed bug would stop. */
function makeFlakyScreen(label: string) {
  const state = { healed: false };
  function FlakyScreen() {
    if (!state.healed) throw new Error(SECRET);
    return <Text>{label}</Text>;
  }
  return { state, FlakyScreen };
}

/**
 * Whole layout modules, not bare components, so `renderRouter` reads their
 * `unstable_settings` too (the root's boundary, the tab stack's anchors).
 */
const ROOT_LAYOUT_MODULE = {
  default: RootLayoutModule.default,
  unstable_settings: RootLayoutModule.unstable_settings,
};
const TABS_LAYOUT_MODULE = { default: TabsLayoutModule.default };
const TAB_STACK_LAYOUT_MODULE = {
  default: TabStackLayoutModule.default,
  unstable_settings: TabStackLayoutModule.unstable_settings,
};

/** Opens `signIn` as the Sign in modal on the root stack. */
function renderSignIn(signIn: () => ReactElement) {
  return renderRouter(
    {
      _layout: ROOT_LAYOUT_MODULE,
      "(tabs)/index": () => <Text>Home screen</Text>,
      "sign-in": signIn,
    },
    { initialUrl: "/sign-in" },
  );
}

/**
 * Opens `movie` at `/movies/1` inside the app's real nesting: the root
 * stack, the native tabs and the shared tab stack, with no boundary of its
 * own, so any boundary it gets is inherited (AC-4).
 */
function renderNestedMovie(movie: () => ReactElement) {
  return renderRouter(
    {
      _layout: ROOT_LAYOUT_MODULE,
      "(tabs)/_layout": TABS_LAYOUT_MODULE,
      [`${TAB_STACK}/_layout`]: TAB_STACK_LAYOUT_MODULE,
      [`${TAB_STACK}/index`]: () => <Text>Home screen</Text>,
      [`${TAB_STACK}/search`]: () => <Text>Search screen</Text>,
      [`${TAB_STACK}/library`]: () => <Text>Library screen</Text>,
      [`${TAB_STACK}/account`]: () => <Text>Account screen</Text>,
      [`${TAB_STACK}/movies/[id]`]: movie,
    },
    { initialUrl: "/movies/1" },
  );
}

beforeEach(() => {
  // React logs every caught render error; the throw here is on purpose.
  jest.spyOn(console, "error").mockImplementation(() => {});
  // The real tab stack names every tab route; the tests mount only a few, so
  // Expo Router warns about the rest, which is expected here.
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

test("a crashing screen shows the error panel, never the error text, and Retry renders it again", async () => {
  const { state, FlakyScreen } = makeFlakyScreen("Sign in screen");
  await renderSignIn(FlakyScreen);

  expect(await screen.findByText(ROUTE_ERROR_TITLE)).toBeOnTheScreen();
  expect(screen.getByText(ROUTE_ERROR_DESCRIPTION)).toBeOnTheScreen();
  expect(screen.queryByText(SECRET, { exact: false })).toBeNull();
  expect(screen.queryByText("Sign in screen")).toBeNull();

  state.healed = true;
  await fireEvent.press(
    screen.getByRole("button", { name: RETRY_ACTION_LABEL }),
  );

  expect(await screen.findByText("Sign in screen")).toBeOnTheScreen();
  expect(screen.queryByText(ROUTE_ERROR_TITLE)).toBeNull();
});

test("a screen under the real tab layouts inherits the boundary", async () => {
  // covers: AC-4. The tab stack exports anchors in `unstable_settings`;
  // naming no `screenErrorBoundary` there must not drop the root's.
  const { FlakyScreen } = makeFlakyScreen("Movie screen");
  await renderNestedMovie(FlakyScreen);

  expect(await screen.findByText(ROUTE_ERROR_TITLE)).toBeOnTheScreen();
  expect(screen.queryByText(SECRET, { exact: false })).toBeNull();
});

test("the panel is announced as an alert and Retry is a named 44pt button", async () => {
  // covers: AC-1 (R4): a crash is never silent to a screen reader, and its
  // button keeps the large control size that gives 44pt (AGENTS.md section 3).
  const { FlakyScreen } = makeFlakyScreen("Sign in screen");
  await renderSignIn(FlakyScreen);

  // A plain View with the alert role is not an accessibility element, so
  // `getByRole("alert")` cannot see it; the role sits on the wrapper.
  expect(await screen.findByTestId("state-panel")).toHaveProp(
    "accessibilityRole",
    "alert",
  );
  expect(screen.getByRole("button", { name: RETRY_ACTION_LABEL })).toHaveProp(
    "controlSize",
    "large",
  );
});

test("Retry on a screen that still throws shows the panel again, never a blank screen", async () => {
  // covers: AC-2, AC-3: a crash that repeats stays on the app's panel.
  const { FlakyScreen } = makeFlakyScreen("Sign in screen");
  await renderSignIn(FlakyScreen);
  await screen.findByText(ROUTE_ERROR_TITLE);

  await fireEvent.press(
    screen.getByRole("button", { name: RETRY_ACTION_LABEL }),
  );

  expect(await screen.findByText(ROUTE_ERROR_TITLE)).toBeOnTheScreen();
  expect(screen.queryByText(SECRET, { exact: false })).toBeNull();
  expect(screen.queryByText("Sign in screen")).toBeNull();
});

test("a crash in one screen leaves the other routes working", async () => {
  // covers: AC-1: the boundary replaces one screen, never the navigator.
  const { FlakyScreen } = makeFlakyScreen("Movie screen");
  await renderNestedMovie(FlakyScreen);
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
    screen.getByRole("button", { name: RETRY_ACTION_LABEL }),
  );

  expect(retry).toHaveBeenCalledTimes(1);
});
