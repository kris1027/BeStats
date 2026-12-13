import { GlassView } from "expo-glass-effect";
import type { ComponentProps } from "react";
import { StyleSheet, View } from "react-native";
import { useReduceTransparency } from "@/lib/reduce-transparency";
import { GlassPlate } from "@/ui/glass/plate";

import { systemGlass } from "./system-glass";

/**
 * Whether this phone draws Apple's Liquid Glass: `systemGlass()` (iOS 26 or
 * later with the API present), and never under Reduce Transparency, which
 * `isLiquidGlassAvailable` does not check (prompts/mobile-media-switch-glass.md at v0.0.105,
 * decision 7). Read once per render; the setting itself is followed live.
 *
 * Governed by apps/mobile/AGENTS.md, Styling.
 */
export function useLiquidGlass(): boolean {
  const reduced = useReduceTransparency();
  return !reduced && systemGlass();
}

type Props = ComponentProps<typeof GlassPlate> & {
  /** A tint for the glass: the dark of the plate it stands in for. */
  tint?: string;
};

/**
 * A floating surface in real Liquid Glass where the phone has it, and the
 * app's `GlassPlate` with its rim and shadow everywhere else (Android, older
 * iOS, Reduce Transparency), so the layout never changes, only the material
 * (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 13). The
 * glass is a layer behind the children, so the caller's classes lay out
 * the surface as they did on the plate. It and
 * `system-glass.ts`, the one reader of the availability checks, are the
 * importers of `expo-glass-effect` (`ui-boundary.test.ts`); keep
 * its parents at full opacity, since glass under a translucent parent
 * stops drawing.
 *
 * Governed by apps/mobile/AGENTS.md, Styling.
 */
export function LiquidSurface({
  tint,
  children,
  style,
  radius,
  ...plate
}: Props) {
  const liquid = useLiquidGlass();
  if (!liquid) {
    return (
      <GlassPlate {...plate} radius={radius} style={style}>
        {children}
      </GlassPlate>
    );
  }
  const {
    plate: _role,
    sheen: _sheen,
    rim: _rim,
    shadow: _shadow,
    ...view
  } = plate;
  return (
    <View
      {...view}
      style={[{ borderRadius: radius, overflow: "hidden" }, style]}
    >
      <GlassView
        pointerEvents="none"
        testID="liquid-glass"
        glassEffectStyle="regular"
        colorScheme="dark"
        tintColor={tint}
        style={StyleSheet.absoluteFill}
      />
      {children}
    </View>
  );
}
