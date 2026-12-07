import { render, screen } from "@testing-library/react-native";
import { GridList } from "@/ui/grid-list";
import { Text } from "@/ui/text";

/**
 * covers: prompts/mobile-flashlist.md AC-4. `GridList` is the one place the
 * catalog and library grids take their spacing, so each card sits in a cell
 * with `gridCellStyle`'s padding, and a header, footer or empty state gets
 * the row gap under it only when it has something to show.
 */
describe("GridList", () => {
  test("draws each card in a padded cell with the row gap under it", async () => {
    await render(
      <GridList
        accessibilityLabel="Grid"
        data={["a", "b", "c"]}
        keyExtractor={(item) => item}
        renderCard={(item) => <Text>{item}</Text>}
      />,
    );
    for (const item of ["a", "b", "c"]) {
      const cell = screen.getByText(item).parent;
      expect(cell).toHaveStyle({ paddingBottom: 20 });
    }
    expect(screen.getByText("a").parent).toHaveStyle({ paddingLeft: 16 });
  });

  test("spaces the header and shows the empty state", async () => {
    await render(
      <GridList<string>
        accessibilityLabel="Grid"
        data={[]}
        renderCard={(item) => <Text>{item}</Text>}
        header={<Text>Header</Text>}
        empty={<Text>Nothing here</Text>}
      />,
    );
    expect(screen.getByText("Header").parent).toHaveStyle({
      paddingBottom: 20,
    });
    expect(screen.getByText("Nothing here")).toBeOnTheScreen();
  });
});
