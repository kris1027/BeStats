import {
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from "expo-glass-effect";
import { Platform } from "react-native";

/**
 * Whether SwiftUI can draw its glass button styles: iOS 26 and later, where
 * `buttonStyle("glass")` exists. Older iOS takes the bordered styles
 * (prompts/mobile-native-segmented-switch.md, part 2, decision 3). Reduce
 * Transparency needs no check here: the system's own glass follows it.
 */
export function systemGlass(): boolean {
  return (
    Platform.OS === "ios" &&
    isGlassEffectAPIAvailable() &&
    isLiquidGlassAvailable()
  );
}

/** The SwiftUI button style for a plain or a prominent control. */
export function buttonLook(prominent: boolean) {
  const glass = systemGlass();
  if (prominent) return glass ? "glassProminent" : "borderedProminent";
  return glass ? "glass" : "bordered";
}
