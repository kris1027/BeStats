import type { V1CatalogItem } from "@bestats/core/api/v1/browse";
import type { LibraryType } from "@bestats/core/catalog/media-type";
import { FlashList } from "@shopify/flash-list";
import type { ReactElement } from "react";
import { useWindowDimensions, View } from "react-native";
import { useCardStates } from "@/features/cards/card-states";

import {
  GRID,
  GRID_END_PADDING,
  gridCardWidth,
  gridCellStyle,
} from "@/ui/grid-layout";
import { GridSlot } from "@/ui/grid-slot";
import { PosterCard } from "./poster-card";

type Props = {
  items: V1CatalogItem[];
  type: LibraryType;
  header?: ReactElement;
  footer?: ReactElement;
  onEndReached?: () => void;
  dateLabel?: (item: V1CatalogItem) => string | null;
  accessibilityLabel: string;
  /** Room above the first row for a pinned bar (`usePinnedBar`). */
  paddingTop?: number;
};

/**
 * The web's poster grid at phone width: three columns of `PosterCard`s in a
 * recycling FlashList, so a long list or search scrolls without rendering
 * every page at once (AGENTS.md section 3, phone width; section 10,
 * pagination; scope M7). The cells, header and footer carry the gutters and
 * gaps (`gridCellStyle`, `GridSlot`), since FlashList takes no column style.
 * Signed in, it reads the cards' own state one page at a time
 * (prompts/mobile-look-card-actions.md at v0.0.105, decision 5).
 */
export function PosterGrid({
  items,
  type,
  header,
  footer,
  onEndReached,
  dateLabel,
  accessibilityLabel,
  paddingTop = 0,
}: Props) {
  const { width } = useWindowDimensions();
  const cardWidth = gridCardWidth(width);
  const known = useCardStates(
    type,
    items.map((item) => item.id),
  );

  return (
    <FlashList
      accessibilityLabel={accessibilityLabel}
      style={{ flex: 1 }}
      contentInsetAdjustmentBehavior="automatic"
      keyboardDismissMode="on-drag"
      data={items}
      numColumns={GRID.columns}
      keyExtractor={(item) => String(item.id)}
      contentContainerStyle={{ paddingBottom: GRID_END_PADDING, paddingTop }}
      ListHeaderComponent={<GridSlot>{header}</GridSlot>}
      ListFooterComponent={<GridSlot>{footer}</GridSlot>}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.6}
      renderItem={({ item, index }) => (
        <View style={gridCellStyle(index, width)}>
          <PosterCard
            item={item}
            type={type}
            width={cardWidth}
            dateLabel={dateLabel?.(item)}
            status={known(item.id)}
          />
        </View>
      )}
    />
  );
}
