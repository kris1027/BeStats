import {
  GlassView,
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from "expo-glass-effect";
import type { ComponentProps } from "react";
import { Platform, StyleSheet, View } from "react-native";

import { GlassPlate } from "@/components/glass/plate";
import { useReduceTransparency } from "@/lib/reduce-transparency";

/**
 * Whether this phone draws Apple's Liquid Glass: iOS 26 or later with the
 * API present, and never under Reduce Transparency, which
 * `isLiquidGlassAvailable` does not check (prompts/mobile-media-switch-glass.md,
 * decision 7). Read once per render; the setting itself is followed live.
 */
export function useLiquidGlass(): boolean {
  const reduced = useReduceTransparency();
  return (
    Platform.OS === "ios" &&
    !reduced &&
    isGlassEffectAPIAvailable() &&
    isLiquidGlassAvailable()
  );
}

type Props = ComponentProps<typeof GlassPlate> & {
  /** A tint for the glass, the personal cyan on a personal score. */
  tint?: string;
};

/**
 * A floating surface in real Liquid Glass where the phone has it, and the
 * app's `GlassPlate` with its rim and shadow everywhere else (Android, older
 * iOS, Reduce Transparency), so the layout never changes, only the material
 * (prompts/mobile-native-segmented-switch.md, part 2, decision 13). The
 * glass is a layer behind the children, so the caller's classes lay out
 * the surface as they did on the plate. The one importer of
 * `expo-glass-effect` with `system-glass.ts` (`ui-boundary.test.ts`); keep
 * its parents at full opacity, since glass under a translucent parent
 * stops drawing.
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
