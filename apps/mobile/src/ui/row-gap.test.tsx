import { render, screen } from "@testing-library/react-native";
import { ROW_CONTENT_STYLE, RowGap } from "@/ui/row-gap";

/**
 * covers: prompts/mobile-flashlist.md AC-4. The horizontal rows lost their
 * `gap-3 px-4` class names to FlashList, so the separator and the content
 * padding must give the same 12 between cards and 16 at each end.
 */
describe("horizontal row spacing", () => {
  test("pads a row 16 at each end, like px-4", () => {
    expect(ROW_CONTENT_STYLE).toEqual({ paddingHorizontal: 16 });
  });

  test("RowGap is a 12 wide space between cards, like gap-3", async () => {
    await render(<RowGap />);
    expect(screen.toJSON()).toHaveStyle({ width: 12 });
  });
});
