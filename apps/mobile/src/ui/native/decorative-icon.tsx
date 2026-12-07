import type { ReactNode } from "react";
import { View } from "react-native";

/**
 * A decorative React Native icon inside a native button: hidden from screen
 * readers, since the button's label names it, and never a touch target of
 * its own (AGENTS.md section 3). Each platform wraps it in its own
 * `RNHostView`, which `@expo/ui/swift-ui` and `@expo/ui/jetpack-compose`
 * export separately.
 */
export function DecorativeIcon({ children }: { children: ReactNode }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    >
      {children}
    </View>
  );
}
