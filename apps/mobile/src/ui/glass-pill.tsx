import type { ReactNode } from "react";
import { View } from "react-native";
import { SURFACES } from "@/ui/glass/plate";
import { StarIcon } from "@/ui/icons";
import { LiquidSurface } from "@/ui/native/liquid-surface";
import { PILL_FONT_SCALE_CAP, PILL_RADIUS } from "@/ui/theme/pill";
import { tokenColor } from "@/ui/theme/token-vars";
import { Text } from "./text";

type PillProps = {
  icon?: ReactNode;
  /** What a screen reader hears for the whole pill. */
  accessibilityLabel?: string;
  /**
   * For a date, which must show whole on a three column card: tighter sides,
   * and the text shrinks only when it does not fit. It sets no
   * `minimumFontScale`: iOS ignores it, and where it applies it would cut a
   * long date at large text (prompts/mobile-date-pill-visible.md at v0.0.105, decision 3).
   */
  fitDate?: boolean;
  /**
   * Stretch to the parent's width with the content centred: a show card's
   * episode or date pill spans the poster (owner's choice, 2026-11-30).
   */
  fill?: boolean;
  /**
   * The card size: 22pt tall with 11pt text, so the badges over a poster
   * match its 22pt buttons (owner's choice, 2026-12-03). Title screens keep
   * the full 28pt pill.
   */
  compact?: boolean;
  children: ReactNode;
};

/**
 * The web's `GlassPill`: plate, glass and rim, fully rounded, bold 13pt text,
 * 28pt tall, with the web's shadow. One component, so the badges on every
 * screen keep the same shape (a new badge reuses
 * `GlassPill`).
 */
export function GlassPill({
  icon,
  accessibilityLabel,
  fitDate = false,
  fill = false,
  compact = false,
  children,
}: PillProps) {
  const height = compact ? "h-[22px] gap-1" : "h-7 gap-1.5";
  const sides = fitDate || compact ? "px-2" : "px-2.5";
  return (
    // Liquid Glass where the phone has it, tinted its plate's dark so the
    // white text and the icon keep their contrast over bright artwork.
    // Scores are never pills: they draw `ScoreRing`
    // (prompts/score-ring-everywhere.md, decision 7).
    <LiquidSurface
      {...SURFACES.neutral}
      tint={tokenColor("color-glass-plate")}
      shadow
      radius={PILL_RADIUS}
      accessible={accessibilityLabel !== undefined}
      accessibilityLabel={accessibilityLabel}
      className={`${height} max-w-full flex-row items-center ${fill ? "self-stretch justify-center" : "self-start"} ${sides}`}
    >
      {icon ? <View className="shrink-0">{icon}</View> : null}
      <Text
        numberOfLines={1}
        maxFontSizeMultiplier={PILL_FONT_SCALE_CAP}
        adjustsFontSizeToFit={fitDate}
        className={`${compact ? "text-[11px]" : "text-[13px]"} leading-none font-bold text-foreground ${fitDate ? "shrink" : ""}`}
      >
        {children}
      </Text>
    </LiquidSurface>
  );
}

/**
 * The filled star a Rate button leads with, amber or cyan by whose score it
 * sets, so the two ratings stay visibly distinct (AGENTS.md section 9). A
 * score itself is shown as `ScoreRing` (prompts/score-ring-everywhere.md).
 */
export function RatingStar({
  tone,
  size = 14,
}: {
  tone: "community" | "personal";
  size?: number;
}) {
  const color = tokenColor(
    tone === "community" ? "color-rating-tmdb" : "color-score-personal",
  );
  return <StarIcon size={size} color={color} fill={color} />;
}
