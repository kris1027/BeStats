import type { V1CatalogItem } from "@bestats/core/api/v1/browse";
import type { LibraryType } from "@bestats/core/catalog/media-type";
import type { ReactElement } from "react";
import { useCardStates } from "@/features/cards/card-states";
import { GridList } from "@/ui/grid-list";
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
 * pagination; scope M7), spaced by `GridList` like the library grid.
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
  const known = useCardStates(
    type,
    items.map((item) => item.id),
  );

  return (
    <GridList
      accessibilityLabel={accessibilityLabel}
      contentInsetAdjustmentBehavior="automatic"
      keyboardDismissMode="on-drag"
      data={items}
      keyExtractor={(item) => String(item.id)}
      header={header}
      footer={footer}
      paddingTop={paddingTop}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.6}
      renderCard={(item, cardWidth) => (
        <PosterCard
          item={item}
          type={type}
          width={cardWidth}
          dateLabel={dateLabel?.(item)}
          status={known(item.id)}
        />
      )}
    />
  );
}
