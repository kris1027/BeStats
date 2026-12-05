import {
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from "expo-glass-effect";
import { Platform } from "react-native";

/**
 * Whether SwiftUI can draw its glass button styles: iOS 26 and later, where
 * `buttonStyle("glass")` exists. Older iOS takes the bordered styles
 * (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 3). Reduce
 * Transparency needs no check here: the system's own glass follows it.
 *
 * Governed by apps/mobile/AGENTS.md, Styling.
 */
export function systemGlass(): boolean {
  return (
    Platform.OS === "ios" &&
    isGlassEffectAPIAvailable() &&
    isLiquidGlassAvailable()
  );
}

/**
 * The SwiftUI button style for a plain or a prominent control.
 * Governed by apps/mobile/AGENTS.md, Styling.
 */
export function buttonLook(prominent: boolean) {
  const glass = systemGlass();
  if (prominent) return glass ? "glassProminent" : "borderedProminent";
  return glass ? "glass" : "bordered";
}

/**
 * Whether SwiftUI's `ContentUnavailableView` exists: iOS 17 and later. The
 * app supports iOS 16.4, where the state panels keep the app's own glass
 * plate (prompts/mobile-native-state-panel.md at v0.0.105, decision 3).
 *
 * Governed by apps/mobile/AGENTS.md, Styling.
 */
export function contentUnavailableAvailable(): boolean {
  return (
    Platform.OS === "ios" && Number.parseInt(String(Platform.Version), 10) >= 17
  );
}
