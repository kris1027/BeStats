import { render, screen } from "@testing-library/react-native";

import { tokenColor } from "@/ui/theme/token-vars";

import { PlatformButton } from "./platform-button";

/**
 * covers: prompts/mobile-web-parity-foundation.md at v0.0.105, AC-4, now drawn by the
 * system's button (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2,
 * decision 12): the personal score trigger takes the personal cyan, so it
 * never reads as a community rating (AGENTS.md section 9); any other button
 * keeps the system's look, and a toggle that is on reads as selected.
 */
test("a score button takes the personal cyan", async () => {
  await render(<PlatformButton label="8" score onPress={() => {}} />);
  expect(screen.getByRole("button", { name: "8" }).props.tint).toBe(
    tokenColor("color-score-personal"),
  );
});

test("a plain button keeps the system's look", async () => {
  await render(<PlatformButton label="Plan" onPress={() => {}} />);
  expect(
    screen.getByRole("button", { name: "Plan" }).props.tint,
  ).toBeUndefined();
});

test("a toggle that is on reads as selected", async () => {
  await render(<PlatformButton label="Watched" pressed onPress={() => {}} />);
  expect(screen.getByRole("button", { name: "Watched" })).toBeSelected();
});

test("a busy button is disabled and keeps its name", async () => {
  await render(<PlatformButton label="Save" busy onPress={() => {}} />);
  expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
});
