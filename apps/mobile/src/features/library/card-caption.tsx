import type { ReactNode } from "react";
import { View } from "react-native";
import { Text } from "@/ui/text";
import { CARD_FONT_SCALE_CAP } from "@/ui/theme/font-scale";

/**
 * The name under a library card's poster, with any `CardLine` below it. Your
 * Library and a profile's library both draw it, so the cards stay one look
 * (AGENTS.md section 3; spec 0044, Layout).
 *
 * It has its own width, as on `PosterCard`: inside `Link asChild` the
 * Pressable's function style may not reach layout, and a long title would widen
 * the card past its column (prompts/mobile-look-search.md at v0.0.105).
 */
export function CardCaption({
  name,
  width,
  children,
}: {
  name: string;
  width: number;
  children?: ReactNode;
}) {
  return (
    <View className="gap-0.5" style={{ width }}>
      <Text
        numberOfLines={2}
        maxFontSizeMultiplier={CARD_FONT_SCALE_CAP}
        className="text-sm font-semibold text-foreground"
      >
        {name}
      </Text>
      {children}
    </View>
  );
}

/** A grey line under a card's name, capped as the poster's width asks. */
export function CardLine({
  numberOfLines,
  children,
}: {
  numberOfLines?: number;
  children: string;
}) {
  return (
    <Text
      numberOfLines={numberOfLines}
      maxFontSizeMultiplier={CARD_FONT_SCALE_CAP}
      className="text-xs text-text-secondary"
    >
      {children}
    </Text>
  );
}
