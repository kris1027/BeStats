import {
  GRID,
  GRID_END_PADDING,
  GRID_ROW_GAP,
  gridCardWidth,
  gridCellStyle,
} from "@/ui/grid-layout";

/**
 * covers: prompts/mobile-flashlist.md AC-4. FlashList v2 splits the width
 * into equal cells and takes no column style or gap, so each cell's padding
 * must put its card exactly where the old FlatList rows did: a 16 edge, 12
 * between cards, 20 between rows and 24 under the last row.
 */

/** Where a card's left edge sits on screen: its cell's start plus padding. */
function cardLeft(index: number, windowWidth: number): number {
  const column = index % GRID.columns;
  const cellLeft = (column * windowWidth) / GRID.columns;
  return cellLeft + gridCellStyle(index, windowWidth).paddingLeft;
}

// A small phone, today's common iPhones, a Pro Max and an odd Android width.
const WIDTHS = [320, 375, 390, 402, 430, 411.4];

describe("gridCellStyle", () => {
  test.each(WIDTHS)("puts the first card 16 from the edge at width %p", (w) => {
    expect(cardLeft(0, w)).toBeCloseTo(GRID.gutter);
  });

  test.each(WIDTHS)(
    "leaves exactly 12 between neighbouring cards at width %p",
    (w) => {
      const card = gridCardWidth(w);
      expect(cardLeft(1, w) - (cardLeft(0, w) + card)).toBeCloseTo(GRID.gap);
      expect(cardLeft(2, w) - (cardLeft(1, w) + card)).toBeCloseTo(GRID.gap);
    },
  );

  test.each(WIDTHS)("keeps every card inside its own cell at width %p", (w) => {
    const cellWidth = w / GRID.columns;
    const card = gridCardWidth(w);
    for (const index of [0, 1, 2]) {
      const { paddingLeft } = gridCellStyle(index, w);
      expect(paddingLeft).toBeGreaterThanOrEqual(0);
      expect(paddingLeft + card).toBeLessThanOrEqual(cellWidth + 1e-9);
    }
  });

  test.each(WIDTHS)(
    "leaves at least the 16 gutter after the last card at width %p",
    (w) => {
      const right = w - (cardLeft(2, w) + gridCardWidth(w));
      expect(right).toBeGreaterThanOrEqual(GRID.gutter);
      // Flooring the card width never costs more than a point per card.
      expect(right - GRID.gutter).toBeLessThan(GRID.columns);
    },
  );

  test("repeats the same column offsets on every row", () => {
    for (const index of [3, 4, 5, 30, 31, 32]) {
      expect(gridCellStyle(index, 390)).toEqual(
        gridCellStyle(index % GRID.columns, 390),
      );
    }
  });

  test("puts the 20 row gap under every cell", () => {
    for (const index of [0, 1, 2, 7]) {
      expect(gridCellStyle(index, 390).paddingBottom).toBe(20);
    }
  });
});

describe("grid end padding", () => {
  test("the last row's gap and the list's end padding add up to the old 24", () => {
    expect(GRID_ROW_GAP).toBe(20);
    expect(GRID_ROW_GAP + GRID_END_PADDING).toBe(24);
  });
});
