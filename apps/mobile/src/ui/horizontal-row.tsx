import { FlashList, type FlashListProps } from "@shopify/flash-list";
import { View } from "react-native";
import { GRID } from "@/ui/grid-layout";

/**
 * A row's side padding, the grid's 16 gutter (`px-4`). FlashList takes plain
 * styles and padding only, so the rows that used `gap-3 px-4` class names
 * carry this and `RowGap` (apps/mobile/AGENTS.md, FlashList rule; scope M7).
 */
export const ROW_CONTENT_STYLE = { paddingHorizontal: GRID.gutter } as const;

/**
 * The space between a row's cards, the grid's 12 gap (`gap-3`), so rows and
 * grids keep one spacing (apps/mobile/AGENTS.md, FlashList rule; scope M7).
 */
export function RowGap() {
  return <View style={{ width: GRID.gap }} />;
}

/**
 * Every horizontal card row (Home's rows, cast, screenshots, More like
 * this) as one recycling FlashList with the row spacing and no scroll bar,
 * so no row has to repeat the recipe (apps/mobile/AGENTS.md, FlashList
 * rule; scope M7). The full screen pager is not a row and draws its own.
 */
export function HorizontalRow<T>(
  props: Omit<
    FlashListProps<T>,
    | "horizontal"
    | "showsHorizontalScrollIndicator"
    | "contentContainerStyle"
    | "ItemSeparatorComponent"
  >,
) {
  return (
    <FlashList
      {...props}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={ROW_CONTENT_STYLE}
      ItemSeparatorComponent={RowGap}
    />
  );
}
