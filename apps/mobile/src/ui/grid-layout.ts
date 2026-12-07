/**
 * Columns and spacing of every poster grid: the 16 edge, 12 between cards,
 * 20 between rows and 24 under the last row. `GridList` lays out real cards
 * with them and `PosterGridSkeleton` its placeholders, so a loading grid has
 * exactly the shape of the grid that replaces it, with no jump when the
 * results arrive (apps/mobile/AGENTS.md, BeStats rules: every screen covers
 * its loading state; scope M7).
 */
export const GRID = {
  columns: 3,
  gutter: 16,
  gap: 12,
  rowGap: 20,
  endPadding: 24,
} as const;

/**
 * A grid card's width at this window width, floored so three cards and their
 * gaps never add up past the gutters and wrap a card to the next row.
 */
export function gridCardWidth(windowWidth: number): number {
  return Math.floor(
    (windowWidth - GRID.gutter * 2 - GRID.gap * (GRID.columns - 1)) /
      GRID.columns,
  );
}

/**
 * The list's own bottom padding. FlashList v2 takes no `columnWrapperStyle`
 * and no `gap` (apps/mobile/AGENTS.md, FlashList rule; scope M7), so each
 * cell and slot carries `GRID.rowGap` as bottom padding, and the list pads
 * only the rest of `GRID.endPadding` under the last one.
 */
export const GRID_END_PADDING = GRID.endPadding - GRID.rowGap;

/**
 * A grid cell's padding. FlashList splits the width into equal cells, so
 * each cell shifts its card to where the old gutter and gap rows put it:
 * card `column` starts at `gutter + column * (card + gap)`, its cell at
 * `column * windowWidth / columns`. The header and empty state keep the full
 * width, since the list itself takes no side padding (apps/mobile/AGENTS.md,
 * FlashList rule; scope M7).
 */
export function gridCellStyle(
  index: number,
  windowWidth: number,
): { paddingLeft: number; paddingBottom: number } {
  const column = index % GRID.columns;
  const card = gridCardWidth(windowWidth);
  const cardLeft = GRID.gutter + column * (card + GRID.gap);
  const cellLeft = (column * windowWidth) / GRID.columns;
  return { paddingLeft: cardLeft - cellLeft, paddingBottom: GRID.rowGap };
}
