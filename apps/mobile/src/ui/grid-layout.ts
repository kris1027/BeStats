/**
 * Columns and spacing of every poster grid. `PosterGrid` lays out real cards
 * with them and `PosterGridSkeleton` its placeholders, so a loading grid has
 * exactly the shape of the grid that replaces it, with no jump when the
 * results arrive (apps/mobile/AGENTS.md, BeStats rules: every screen covers
 * its loading state).
 */
export const GRID = { columns: 3, gutter: 16, gap: 12 } as const;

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
 * Space under every grid row, header and footer. FlashList v2 takes no
 * `columnWrapperStyle` and no `gap` (scope M7), so each cell, the header and
 * the footer carry this as bottom padding instead, and the list's own bottom
 * padding shrinks by it to keep the old 24 under the last row.
 */
export const GRID_ROW_GAP = 20;

/** The list's bottom padding under its last row or footer slot. */
export const GRID_END_PADDING = 24 - GRID_ROW_GAP;

/**
 * A grid cell's padding. FlashList splits the width into equal cells, so
 * each cell shifts its card to where the old gutter and gap rows put it:
 * card `column` starts at `gutter + column * (card + gap)`, its cell at
 * `column * windowWidth / columns`. The header and empty state keep the full
 * width, since the list itself takes no side padding.
 */
export function gridCellStyle(
  index: number,
  windowWidth: number,
): { paddingLeft: number; paddingBottom: number } {
  const column = index % GRID.columns;
  const card = gridCardWidth(windowWidth);
  const cardLeft = GRID.gutter + column * (card + GRID.gap);
  const cellLeft = (column * windowWidth) / GRID.columns;
  return { paddingLeft: cardLeft - cellLeft, paddingBottom: GRID_ROW_GAP };
}
