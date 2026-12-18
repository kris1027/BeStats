import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import {
  HEADER_BACKGROUND,
  rootScreenLayout,
  STACK_SCREEN_OPTIONS,
} from "./stack-options";
import { tokenColor } from "./token-vars";

/**
 * covers: prompts/ambient-background.md, decision 6 and AC-4: screens are
 * transparent over the ambient background, and the header takes the
 * page's base colour, so bar and page meet without a seam.
 */
test("screens are clear and headers take the ambient base", () => {
  const base = tokenColor("color-ambient-base");
  expect(STACK_SCREEN_OPTIONS.contentStyle.backgroundColor).toBe("transparent");
  expect(STACK_SCREEN_OPTIONS.headerStyle.backgroundColor).toBe(base);
  expect(HEADER_BACKGROUND).toBe(base);
});

/**
 * covers: spec 0043, AC-4: the visibility sheet keeps the system's sheet
 * background, since the ambient layer drew over its content on iOS, while
 * every other root screen keeps the ambient layer.
 */
test("the root stack leaves its sheets bare", async () => {
  const layout = rootScreenLayout(["visibility-choice"]);
  await render(
    layout({
      route: { name: "visibility-choice" },
      children: <Text>sheet</Text>,
    }),
  );
  expect(screen.getByText("sheet")).toBeOnTheScreen();
  expect(
    screen.queryByTestId("ambient-background", { includeHiddenElements: true }),
  ).toBeNull();

  await render(
    layout({ route: { name: "sign-in" }, children: <Text>page</Text> }),
  );
  expect(
    screen.getByTestId("ambient-background", { includeHiddenElements: true }),
  ).toBeOnTheScreen();
});
