import { Children, type ReactNode } from "react";
import { View } from "react-native";

import { Text } from "@/ui/text";
import { PILL_FONT_SCALE_CAP } from "@/ui/theme/pill";

/** One cell of a stat strip: its value over its label, both centred. */
export const STAT_CELL =
  "flex-1 items-center justify-center gap-1.5 px-1.5 py-3";

/**
 * A cell's label shares the strip's fixed height, so it stops growing where a
 * pill's label does (apps/mobile/AGENTS.md, Styling).
 */
export function StatLabel({ children }: { children: string }) {
  return (
    <Text
      maxFontSizeMultiplier={PILL_FONT_SCALE_CAP}
      numberOfLines={1}
      className="text-xs text-text-secondary"
    >
      {children}
    </Text>
  );
}

/**
 * A cell's plain value, capped with its label so the two keep their ratio. It
 * wraps unless `numberOfLines` says otherwise: a title's runtime can break
 * between words, while a profile's count must never break inside a number.
 */
export function StatValue({
  children,
  numberOfLines,
}: {
  children: string;
  numberOfLines?: number;
}) {
  return (
    <Text
      maxFontSizeMultiplier={PILL_FONT_SCALE_CAP}
      numberOfLines={numberOfLines}
      className="text-xl font-bold text-foreground"
    >
      {children}
    </Text>
  );
}

/**
 * Cells of equal width in one row with hairlines between them, shared by the
 * title page's strip and a profile's (spec 0045, AC-12), so the two can never
 * drift apart. It draws no surface: the caller owns the plate.
 *
 * Each cell takes a percentage width, not `flex-1`: inside a native host
 * (`RNHostView`) the row is first measured before its width is known, and Yoga
 * keeps the flex basis from that pass, which is the content's own width, so
 * the cells would stay uneven. A percentage is worked out on every pass.
 */
export function StatRow({ children }: { children: ReactNode }) {
  const cells = Children.toArray(children).filter(Boolean);
  return (
    <View className="flex-row">
      {cells.map((cell, index) => (
        <View
          // biome-ignore lint/suspicious/noArrayIndexKey: the cells keep their order
          key={index}
          className={
            index === 0 ? "flex-row" : "flex-row border-l border-border"
          }
          style={{ width: `${100 / cells.length}%` }}
        >
          {cell}
        </View>
      ))}
    </View>
  );
}
