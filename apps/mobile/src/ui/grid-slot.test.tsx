import { render, screen } from "@testing-library/react-native";
import { GridSlot } from "@/ui/grid-slot";
import { Text } from "@/ui/text";

/**
 * covers: prompts/mobile-flashlist.md AC-4. A grid's header, footer and
 * empty state carry the 20 row gap FlatList's `gap` gave them, and an empty
 * slot (a footer with nothing to show) adds no stray space.
 */
describe("GridSlot", () => {
  test("draws its content with the 20 row gap under it", async () => {
    await render(
      <GridSlot>
        <Text>Header</Text>
      </GridSlot>,
    );
    const slot = screen.getByText("Header").parent;
    expect(slot).toHaveStyle({ paddingBottom: 20 });
  });

  test.each([
    ["undefined", undefined],
    ["null", null],
    ["false", false],
  ])("draws nothing at all for %s content", async (_, content) => {
    await render(<GridSlot>{content}</GridSlot>);
    expect(screen.toJSON()).toBeNull();
  });

  test("still draws content that is the number zero", async () => {
    await render(
      <GridSlot>
        <Text>{0}</Text>
      </GridSlot>,
    );
    expect(screen.getByText("0")).toBeOnTheScreen();
  });
});
