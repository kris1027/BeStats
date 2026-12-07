import { render, screen } from "@testing-library/react-native";

import { LoadingState } from "./centered-state";
import { gridCardWidth } from "./grid-layout";
import { tokenColor } from "./theme/token-vars";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
  useCanGoBack: () => false,
}));

/**
 * covers: prompts/mobile-web-parity-foundation.md at v0.0.105, requirement 11 and AC-5
 * (skeletons, not spinners; hidden from screen readers; the wait announced
 * once by its label)
 */

test("a loading screen announces its wait once and hides its skeletons", async () => {
  await render(<LoadingState layout="grid" label="Loading results" />);
  expect(screen.getAllByRole("progressbar")).toHaveLength(1);
  expect(screen.getByLabelText("Loading results")).toBeOnTheScreen();
  const skeletons = screen.getAllByTestId("skeleton", {
    includeHiddenElements: true,
  });
  expect(skeletons.length).toBeGreaterThan(0);
  for (const skeleton of skeletons) {
    expect(skeleton).not.toBeVisible();
  }
});

test("grid cards fill three columns inside the gutters", () => {
  // 375pt phone: 375 minus two 16pt gutters and two 12pt gaps, over three.
  expect(gridCardWidth(375)).toBe(106);
});

test("a title screen loads behind its hero shaped skeleton, not a spinner", async () => {
  await render(<LoadingState layout="title" label="Loading the movie" />);
  expect(screen.getByLabelText("Loading the movie")).toBeOnTheScreen();
  // Backdrop, poster, two lines, two genre pills, and two action pills.
  expect(
    screen.getAllByTestId("skeleton", { includeHiddenElements: true }),
  ).toHaveLength(8);
});

test("Account loads behind its panel and rows, with no posters", async () => {
  // prompts/mobile-look-verify-extras.md at v0.0.105, decision 5
  await render(<LoadingState layout="account" label="Loading your account" />);
  expect(screen.getByLabelText("Loading your account")).toBeOnTheScreen();
  const skeletons = screen.getAllByTestId("skeleton", {
    includeHiddenElements: true,
  });
  // Name, email and Sign out in the panel, then three rows.
  expect(skeletons).toHaveLength(6);
  for (const skeleton of skeletons) {
    expect(skeleton.props.style).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ aspectRatio: 2 / 3 })]),
    );
  }
});

test("a skeleton is the flat grouped fill, with no glass", async () => {
  // prompts/mobile-grouped-surfaces.md, requirement 2
  await render(<LoadingState layout="title" label="Loading the movie" />);
  const [skeleton] = screen.getAllByTestId("skeleton", {
    includeHiddenElements: true,
  });
  expect(skeleton.children[0]).toHaveStyle({
    backgroundColor: tokenColor("color-grouped"),
  });
  expect(
    screen.queryAllByTestId("glass-blur", { includeHiddenElements: true }),
  ).toHaveLength(0);
});
