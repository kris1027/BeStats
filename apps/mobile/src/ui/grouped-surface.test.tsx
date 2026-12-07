import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { GroupedSurface } from "./grouped-surface";
import { lengthToken, tokenColor } from "./theme/token-vars";

/**
 * covers: prompts/mobile-grouped-surfaces.md, requirement 1 (an opaque
 * color-grouped fill at radius-panel, with no glass layers)
 */

test("a grouped surface is the flat fill at the panel radius", async () => {
  await render(
    <GroupedSurface testID="surface">
      <Text>Facts</Text>
    </GroupedSurface>,
  );
  expect(screen.getByTestId("surface")).toHaveStyle({
    backgroundColor: tokenColor("color-grouped"),
    borderRadius: lengthToken("radius-panel"),
  });
  expect(screen.queryByTestId("glass-blur")).toBeNull();
  expect(screen.getByText("Facts")).toBeOnTheScreen();
});

test("a grouped surface takes a shape's own radius", async () => {
  await render(<GroupedSurface testID="surface" radius={6} />);
  expect(screen.getByTestId("surface")).toHaveStyle({ borderRadius: 6 });
});
