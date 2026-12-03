import {
  formatCalculatedRating,
  formatPersonalScore,
} from "@bestats/core/format";
import type { ReactNode } from "react";
import { View } from "react-native";

import { StarIcon } from "@/components/icons";
import { formatCommunityRating } from "@/lib/community-rating";
import { PILL_FONT_SCALE_CAP, PILL_RADIUS } from "@/theme/pill";
import { tokenColor } from "@/theme/token-vars";

import { SURFACES } from "./glass/plate";
import { LiquidSurface } from "./native/liquid-surface";
import { Text } from "./text";

type PillProps = {
  icon?: ReactNode;
  /**
   * `score` is the personal rating look: its own darker plate and the cyan
   * rim, the only coloured rim, so a personal score is never mistaken for a
   * community rating (AGENTS.md section 9).
   */
  tone?: "neutral" | "score";
  /** What a screen reader hears for the whole pill. */
  accessibilityLabel?: string;
  /**
   * For a date, which must show whole on a three column card: tighter sides,
   * and the text shrinks only when it does not fit. It sets no
   * `minimumFontScale`: iOS ignores it, and where it applies it would cut a
   * long date at large text (prompts/mobile-date-pill-visible.md, decision 3).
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
 * screen keep the same shape (components/AGENTS.md, a new badge reuses
 * `GlassPill`).
 */
export function GlassPill({
  icon,
  tone = "neutral",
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
    // white text and the star keep their contrast over bright artwork. A
    // personal score takes its own darker plate and the cyan rim, so it
    // never reads as a community rating (AGENTS.md section 9). A cyan tint
    // hid the cyan star and washed out the number, so the owner moved the
    // cyan back to the rim on 2026-11-30.
    <LiquidSurface
      {...SURFACES[tone]}
      tint={tokenColor(
        tone === "score" ? "color-glass-plate-score" : "color-glass-plate",
      )}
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
 * The filled star a rating pill leads with, amber or cyan by whose it is, so
 * the two ratings stay visibly distinct (AGENTS.md section 9). 14pt in a
 * pill; the icon key draws it at its own size, beside the other marks.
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

/**
 * A community rating in amber, named by its catalog for screen readers
 * ("TMDB rating 7.4", "IGDB community rating 81.0"), as the web's
 * `TmdbRatingBadge` and `IgdbRatingBadge`. Renders nothing with no rating:
 * absent is not zero (AGENTS.md section 3).
 */
export function CommunityRatingBadge({
  source,
  value,
}: {
  source: "TMDB" | "IGDB";
  value: number | null;
}) {
  if (value === null) return null;
  const noun = source === "IGDB" ? "community rating" : "rating";
  const text = formatCommunityRating(value);
  return (
    <GlassPill
      icon={<RatingStar tone="community" />}
      accessibilityLabel={`${source} ${noun} ${text}`}
    >
      {text}
    </GlassPill>
  );
}

/**
 * The user's own score in cyan on the score plate. It still renders with no
 * score, as "Not rated", since that is a state the user can act on.
 */
export function PersonalScoreBadge({ value }: { value: number | null }) {
  const text = formatPersonalScore(value);
  return (
    <GlassPill
      tone="score"
      icon={<RatingStar tone="personal" />}
      accessibilityLabel={`Your score ${text}`}
    >
      {text}
    </GlassPill>
  );
}

/**
 * A calculated season or show rating, cyan because it is still the user's,
 * always to one decimal (AGENTS.md section 9). `label` names it for screen
 * readers where no visible label does.
 */
export function CalculatedRatingBadge({
  value,
  label,
}: {
  value: number | null;
  label?: string;
}) {
  const text = formatCalculatedRating(value);
  return (
    <GlassPill
      tone="score"
      icon={<RatingStar tone="personal" />}
      accessibilityLabel={label ? `${label} ${text}` : text}
    >
      {text}
    </GlassPill>
  );
}
