import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import type { CardActionLook } from "@/features/cards/library-actions";
import { GlassPlate } from "@/ui/glass/plate";
import { PlanIcon, PlannedIcon, WatchedIcon, XIcon } from "@/ui/icons";
import { PILL_RADIUS } from "@/ui/theme/pill";
import { tokenColor } from "@/ui/theme/token-vars";

/** The smallest tap area a control gets (AGENTS.md section 3). */
const MIN_TOUCH_TARGET = 44;

/**
 * Drawn size, kept small so the button never crowds the poster (owner's
 * choice, 2026-12-03); `hitSlop` stretches the tap area to 44 points
 * (section 3).
 */
export const CARD_ACTION_SIZE = 22;
const HIT_SLOP = (MIN_TOUCH_TARGET - CARD_ACTION_SIZE) / 2;

/** The icon size that keeps the web's icon to plate ratio. */
const ACTION_ICON_SIZE = 11;

/**
 * Icon and sheen per look, the web's tracking marks in place of text glyphs
 * (prompts/mobile-web-parity-foundation.md at v0.0.105, decision 9). The green is only
 * ever the Planned bookmark (packages/core/AGENTS.md, Design
 * rules); the others stay neutral, never the personal cyan or the
 * community rating scale. Watched takes the brighter selected glass, as the web's
 * pressed toggle does.
 */
const LOOKS: Record<
  CardActionLook,
  { icon: (size: number) => ReactNode; sheen: "glass" | "selected" }
> = {
  plan: { icon: (size) => <PlanIcon size={size} />, sheen: "glass" },
  planned: { icon: (size) => <PlannedIcon size={size} />, sheen: "glass" },
  watched: {
    icon: (size) => <WatchedIcon filled size={size} />,
    sheen: "selected",
  },
  remove: {
    icon: (size) => (
      <XIcon
        size={size}
        color={tokenColor("color-foreground")}
        strokeWidth={2.5}
      />
    ),
    sheen: "glass",
  },
};

/**
 * A library card's round quick action button, the app's `CardRoundButton`
 * (prompts/mobile-card-quick-actions.md at v0.0.105, decision 3). It is its own pressable
 * beside the card's link, never inside it, so a screen reader reads the link
 * and then the button with the web's label, and its tap area is never under
 * 44 points (AGENTS.md section 3).
 */
export function CardActionButton({
  look,
  label,
  disabled,
  onPress,
}: {
  look: CardActionLook;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const style = LOOKS[look];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={HIT_SLOP}
      onPress={onPress}
      style={{
        width: CARD_ACTION_SIZE,
        height: CARD_ACTION_SIZE,
        opacity: disabled ? 0.6 : 1,
      }}
    >
      <GlassPlate
        sheen={style.sheen}
        shadow
        radius={PILL_RADIUS}
        className="flex-1 items-center justify-center"
      >
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {style.icon(ACTION_ICON_SIZE)}
        </View>
      </GlassPlate>
    </Pressable>
  );
}
