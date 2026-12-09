import { render, screen, userEvent } from "@testing-library/react-native";

import { ScoreSheet } from "./score-sheet.android";

/**
 * covers: docs/specs/0041-native-android-sheets/index.md, AC-4 and AC-7 (the
 * Android score sheet: the picked score is announced as selected, as iOS
 * does with `isSelected`, one tap saves once, and before air the scores lock
 * while Clear rating stays usable)
 */
function sheet(overrides: Partial<Parameters<typeof ScoreSheet>[0]> = {}) {
  return {
    visible: true,
    title: "The Matrix",
    rating: 8,
    onPick: jest.fn(),
    onClear: jest.fn(),
    onClose: jest.fn(),
    ...overrides,
  };
}

test("the picked score is selected and the others are not", async () => {
  await render(<ScoreSheet {...sheet()} />);

  expect(
    screen.getByRole("button", { name: "Score The Matrix 8", selected: true }),
  ).toBeOnTheScreen();
  expect(
    screen.getByRole("button", { name: "Score The Matrix 7", selected: false }),
  ).toBeOnTheScreen();
});

test("a tap on a score saves it once", async () => {
  const user = userEvent.setup();
  const props = sheet();
  await render(<ScoreSheet {...props} />);

  await user.press(screen.getByRole("button", { name: "Score The Matrix 6" }));

  expect(props.onPick).toHaveBeenCalledTimes(1);
  expect(props.onPick).toHaveBeenCalledWith(6);
});

test("before air the scores lock and Clear rating still works", async () => {
  const user = userEvent.setup();
  const props = sheet({ unavailableNote: "Airs Jan 12, 2027", rating: 7 });
  await render(<ScoreSheet {...props} />);

  expect(screen.getByText("Airs Jan 12, 2027")).toBeOnTheScreen();
  expect(
    screen.getByRole("button", { name: "Score The Matrix 7" }),
  ).toBeDisabled();
  await user.press(
    screen.getByRole("button", { name: "Clear rating for The Matrix" }),
  );
  expect(props.onClear).toHaveBeenCalledTimes(1);
});

test("Done and a dismiss close without saving", async () => {
  const user = userEvent.setup();
  const props = sheet();
  await render(<ScoreSheet {...props} />);

  await user.press(screen.getByRole("button", { name: "Dismiss sheet" }));
  await user.press(screen.getByText("Done"));

  expect(props.onClose).toHaveBeenCalledTimes(2);
  expect(props.onPick).not.toHaveBeenCalled();
  expect(props.onClear).not.toHaveBeenCalled();
});

test("a closed sheet draws nothing", async () => {
  await render(<ScoreSheet {...sheet({ visible: false })} />);

  expect(screen.queryByText("Your score")).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
});

test("all ten scores show, each read once by its full name", async () => {
  await render(<ScoreSheet {...sheet()} />);

  for (let value = 1; value <= 10; value += 1) {
    // AC-7: the name is the label alone, never "Score The Matrix 8, 8".
    expect(
      screen.getByRole("button", { name: `Score The Matrix ${value}` }),
    ).toBeOnTheScreen();
  }
  expect(screen.getByText("Your score")).toBeOnTheScreen();
});

test("with no stored score nothing is selected and Clear rating is absent", async () => {
  await render(<ScoreSheet {...sheet({ rating: null })} />);

  expect(screen.queryAllByRole("button", { selected: true })).toHaveLength(0);
  expect(
    screen.queryByRole("button", { name: "Clear rating for The Matrix" }),
  ).toBeNull();
});

test("Clear rating removes a stored score without picking one", async () => {
  const user = userEvent.setup();
  const props = sheet();
  await render(<ScoreSheet {...props} />);

  await user.press(
    screen.getByRole("button", { name: "Clear rating for The Matrix" }),
  );

  expect(props.onClear).toHaveBeenCalledTimes(1);
  expect(props.onPick).not.toHaveBeenCalled();
});

test("a locked score refuses a tap", async () => {
  const user = userEvent.setup();
  const props = sheet({ unavailableNote: "Airs Jan 12, 2027", rating: null });
  await render(<ScoreSheet {...props} />);

  await user.press(screen.getByRole("button", { name: "Score The Matrix 5" }));

  expect(props.onPick).not.toHaveBeenCalled();
});

test("released titles show no gate line and every score is enabled", async () => {
  await render(<ScoreSheet {...sheet({ unavailableNote: null })} />);

  expect(screen.queryByText(/^Airs/)).toBeNull();
  expect(
    screen.getByRole("button", { name: "Score The Matrix 1" }),
  ).toBeEnabled();
  expect(
    screen.getByRole("button", { name: "Score The Matrix 10" }),
  ).toBeEnabled();
});

test("each score names its own title", async () => {
  await render(<ScoreSheet {...sheet({ title: "Hades II", rating: null })} />);

  expect(
    screen.getByRole("button", { name: "Score Hades II 9" }),
  ).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: /The Matrix/ })).toBeNull();
});
