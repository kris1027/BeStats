import { FlashList, type FlashListProps } from "@shopify/flash-list";
import type { ReactElement, ReactNode } from "react";
import { useWindowDimensions, View } from "react-native";
import {
  GRID,
  GRID_END_PADDING,
  gridCardWidth,
  gridCellStyle,
} from "@/ui/grid-layout";
import { GridSlot } from "@/ui/grid-slot";

type Props<T> = Omit<
  FlashListProps<T>,
  | "numColumns"
  | "style"
  | "contentContainerStyle"
  | "ListHeaderComponent"
  | "ListFooterComponent"
  | "ListEmptyComponent"
  | "renderItem"
> & {
  /** One card, drawn at `cardWidth`; the cell around it places it. */
  renderCard: (item: T, cardWidth: number) => ReactElement;
  header?: ReactNode;
  footer?: ReactNode;
  empty?: ReactNode;
  /** Room above the first row for a pinned bar (`usePinnedBar`). */
  paddingTop?: number;
};

/**
 * Every three column poster grid, the catalog's and the library's, as one
 * recycling FlashList (apps/mobile/AGENTS.md, FlashList rule; scope M7).
 * FlashList v2 takes no column style and no `gap`, so the spacing lives
 * here once: each cell takes `gridCellStyle`, the header, footer and empty
 * state a `GridSlot`, and the list the end padding. Both grids keep the
 * 16 / 12 / 20 / 24 shape of `GRID` and can never drift apart.
 */
export function GridList<T>({
  renderCard,
  header,
  footer,
  empty,
  paddingTop = 0,
  ...list
}: Props<T>) {
  const { width } = useWindowDimensions();
  const cardWidth = gridCardWidth(width);
  return (
    <FlashList
      {...list}
      style={{ flex: 1 }}
      numColumns={GRID.columns}
      contentContainerStyle={{ paddingBottom: GRID_END_PADDING, paddingTop }}
      ListHeaderComponent={<GridSlot>{header}</GridSlot>}
      ListFooterComponent={<GridSlot>{footer}</GridSlot>}
      ListEmptyComponent={<GridSlot>{empty}</GridSlot>}
      renderItem={({ item, index }) => (
        <View style={gridCellStyle(index, width)}>
          {renderCard(item, cardWidth)}
        </View>
      )}
    />
  );
}
