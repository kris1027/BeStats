import { HEADER_BACKGROUND, STACK_SCREEN_OPTIONS } from "./stack-options";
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
