import { render, screen, userEvent } from "@testing-library/react-native";

import { MediaSwitchView } from "./media-switch";

/**
 * covers: prompts/mobile-native-segmented-switch.md at v0.0.105, requirements 1 and 2
 * (the three types in order as the system picker's segments, the chosen one
 * selected, a pick handed back), through `jest.setup.ts`'s picker stand in.
 */

test("each type is a segment, the chosen one selected", async () => {
  await render(<MediaSwitchView value="movie" onChange={() => {}} />);
  expect(screen.getByLabelText("Media type")).toBeOnTheScreen();
  expect(screen.getAllByRole("tab")).toHaveLength(3);
  expect(
    screen
      .getAllByText(/^(Shows|Movies|Games)$/)
      .map((label) => label.props.children),
  ).toEqual(["Shows", "Movies", "Games"]);
  expect(screen.getByRole("tab", { name: "Shows" })).not.toBeSelected();
  expect(screen.getByRole("tab", { name: "Movies" })).toBeSelected();
  expect(screen.getByRole("tab", { name: "Games" })).not.toBeSelected();
});

test("picking a segment hands its type back", async () => {
  const onChange = jest.fn();
  const user = userEvent.setup();
  await render(<MediaSwitchView value="tv" onChange={onChange} />);
  await user.press(screen.getByRole("tab", { name: "Games" }));
  expect(onChange).toHaveBeenCalledWith("game");
});
