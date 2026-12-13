import { communityRatingColor } from "@bestats/core/rating-scale";
import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { Text } from "@/ui/text";
import { tokenColor, tokenColorAlpha } from "@/ui/theme/token-vars";

/**
 * Whose score a ring shows: the catalog's on the red to green scale, the
 * user's in cyan.
 */
export type ScoreRingTone = "community" | "personal";

/**
 * The ring's sizes (prompts/score-ring-everywhere.md, decision 1): the stat
 * strip, a poster's corner, a row or line beside text, and the icon key,
 * which draws no number.
 */
export const SCORE_RING_SIZES = {
  strip: { ring: 50, stroke: 4.5, text: "text-base" },
  card: { ring: 30, stroke: 3, text: "text-[11px]" },
  inline: { ring: 32, stroke: 3, text: "text-xs" },
  key: { ring: 18, stroke: 2.5, text: null },
} as const;

export type ScoreRingSize = keyof typeof SCORE_RING_SIZES;

/** The ring's text sits in a fixed circle, so Dynamic Type stops early. */
const RING_FONT_SCALE_CAP = 1.2;

/**
 * The share of the ring a 0 to 10 score fills, clamped, at full precision:
 * rounding is for the printed number only (AGENTS.md section 9).
 */
export function ringShare(value: number | null): number {
  return value === null ? 0 : Math.min(Math.max(value / 10, 0), 1);
}

/**
 * The app's one score mark (prompts/score-ring-everywhere.md): a ring filled
 * to the score's share of 10. A community rating's arc takes core's
 * `communityRatingColor`, red through amber to yellow-green by its value
 * (prompts/community-rating-scale.md); the user's own or calculated rating
 * is always cyan, which the scale never reaches, so the two stay distinct
 * (AGENTS.md section 9; packages/core/AGENTS.md, the meaning colours). With no value it is a dashed outline around `text`, the stat
 * strip's "Rate it" invitation; every other caller draws no ring for no
 * value, since absent is not zero. `plate` fills the inside with the opaque
 * plate for a ring over artwork (the plate rule). The caller names the
 * score for screen readers, on the ring's accessible parent.
 */
export function ScoreRing({
  value,
  tone,
  text = "",
  size = "strip",
  plate = false,
}: {
  value: number | null;
  tone: ScoreRingTone;
  text?: string;
  size?: ScoreRingSize;
  plate?: boolean;
}) {
  const preset = SCORE_RING_SIZES[size];
  const { ring, stroke } = preset;
  const radius = (ring - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const centre = ring / 2;
  const empty = value === null;
  const color =
    tone === "community" && value !== null
      ? communityRatingColor(value)
      : tokenColor("color-score-personal");
  return (
    <View
      testID="score-ring"
      style={{ width: ring, height: ring }}
      className={`justify-center ${plate ? "rounded-full shadow-md" : ""}`}
    >
      <Svg width={ring} height={ring} style={{ position: "absolute" }}>
        {plate ? (
          <Circle
            testID="score-ring-plate"
            cx={centre}
            cy={centre}
            r={ring / 2}
            fill={tokenColor("color-glass-plate")}
          />
        ) : null}
        <Circle
          // react-native-svg keeps a dash pattern once set, so a ring that
          // gains a score would keep its dashed track; a new key remounts it.
          key={empty ? "dashed" : "solid"}
          cx={centre}
          cy={centre}
          r={radius}
          stroke={tokenColorAlpha("color-foreground", empty ? 0.35 : 0.14)}
          strokeWidth={empty ? Math.min(stroke, 2) : stroke}
          strokeDasharray={empty ? "4 4" : undefined}
          fill="none"
        />
        {empty ? null : (
          <Circle
            testID="score-ring-arc"
            cx={centre}
            cy={centre}
            r={radius}
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${circumference * ringShare(value)} ${circumference}`}
            // From twelve o'clock, clockwise.
            transform={`rotate(-90 ${centre} ${centre})`}
            fill="none"
          />
        )}
      </Svg>
      {preset.text === null || text === "" ? null : (
        <Text
          maxFontSizeMultiplier={RING_FONT_SCALE_CAP}
          numberOfLines={1}
          className={
            empty
              ? "text-center text-[22px] text-text-secondary"
              : `text-center ${preset.text} font-bold text-foreground`
          }
          style={{ fontVariant: ["tabular-nums"] }}
        >
          {text}
        </Text>
      )}
    </View>
  );
}
