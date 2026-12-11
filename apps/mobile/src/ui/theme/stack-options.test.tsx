import { HEADER_BACKGROUND, STACK_SCREEN_OPTIONS } from "./stack-options";
import { tokenColor } from "./token-vars";

/**
 * covers: prompts/black-page-background.md, AC-1 and AC-2: every screen and
 * its header are the page's black, so bar and page meet without a seam.
 */
test("screens and headers are painted the background token's black", () => {
  const black = tokenColor("color-background");
  expect(STACK_SCREEN_OPTIONS.contentStyle.backgroundColor).toBe(black);
  expect(STACK_SCREEN_OPTIONS.headerStyle.backgroundColor).toBe(black);
  expect(HEADER_BACKGROUND).toBe(black);
});
