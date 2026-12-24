import { render, screen, userEvent } from "@testing-library/react-native";
import { Platform } from "react-native";

import { GO_HOME_LABEL, StatePanel } from "./centered-state";
import { lengthToken, tokenColor } from "./theme/token-vars";

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: mockReplace }),
  useCanGoBack: () => false,
}));

/**
 * covers: prompts/mobile-native-state-panel.md at v0.0.105, decisions 2, 3, 5 and 7 (the
 * system's view on iOS 17 and later with the words, one way out and the
 * alert role kept); prompts/mobile-grouped-surfaces.md, AC-3 (the flat
 * grouped panel at `radius-panel` on iOS 16)
 */
function onIos(version: string) {
  jest.spyOn(Platform, "Version", "get").mockReturnValue(version);
}

afterEach(() => jest.restoreAllMocks());

test("an error is the system's view, announced, with its Retry", async () => {
  onIos("27.2");
  const retry = jest.fn();
  const user = userEvent.setup();
  await render(
    <StatePanel
      tone="error"
      title="Couldn't load your list"
      description="Try again in a moment."
      action={{ label: "Retry", onPress: retry }}
    />,
  );
  // Not a single accessible element, so its button stays reachable on its
  // own; the role is on the wrapper, as it was on the glass plate.
  expect(screen.getByTestId("state-panel")).toHaveProp(
    "accessibilityRole",
    "alert",
  );
  expect(screen.getByText("Couldn't load your list")).toBeOnTheScreen();
  expect(screen.queryByTestId("liquid-glass")).toBeNull();
  await user.press(screen.getByRole("button", { name: "Retry" }));
  expect(retry).toHaveBeenCalledTimes(1);
});

test("an error with no action of its own still offers a way out", async () => {
  onIos("27.2");
  const user = userEvent.setup();
  await render(<StatePanel tone="error" title="Not found" />);
  await user.press(screen.getByRole("button", { name: GO_HOME_LABEL }));
  expect(mockReplace).toHaveBeenCalledWith("/");
});

test("a description that goes away leaves the system's view", async () => {
  onIos("27.2");
  const panel = await render(
    <StatePanel title="This profile is private" description="Request sent" />,
  );
  expect(screen.getByText("Request sent")).toBeOnTheScreen();
  await panel.rerender(<StatePanel title="This profile is private" />);
  expect(screen.queryByText("Request sent")).toBeNull();
  expect(screen.getByText("This profile is private")).toBeOnTheScreen();
});

test("iOS 16, which has no such view, draws the flat grouped panel", async () => {
  onIos("16.4");
  await render(
    <StatePanel
      title="Nothing here"
      action={{ label: "Browse", onPress: () => {} }}
    />,
  );
  expect(screen.getByText("Nothing here")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Browse" })).toBeOnTheScreen();
  expect(screen.getByTestId("state-panel")).toHaveStyle({
    backgroundColor: tokenColor("color-grouped"),
    borderRadius: lengthToken("radius-panel"),
  });
  expect(screen.queryByTestId("glass-blur")).toBeNull();
});
