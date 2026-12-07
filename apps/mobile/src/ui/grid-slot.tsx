import type { ReactNode } from "react";
import { View } from "react-native";
import { GRID } from "@/ui/grid-layout";

/**
 * A grid's header, footer or empty state with the row gap under it, which
 * the list's `gap` gave before FlashList (apps/mobile/AGENTS.md, FlashList
 * rule; scope M7). Draws nothing for an empty slot, so no stray gap shows.
 */
export function GridSlot({ children }: { children?: ReactNode }) {
  if (children === undefined || children === null || children === false) {
    return null;
  }
  return <View style={{ paddingBottom: GRID.rowGap }}>{children}</View>;
}
