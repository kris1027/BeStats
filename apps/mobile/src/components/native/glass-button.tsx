import {
  Button,
  Host,
  HStack,
  ProgressView,
  RNHostView,
  Text,
} from "@expo/ui/swift-ui";
import {
  accessibilityAddTraits,
  accessibilityLabel,
  buttonStyle,
  controlSize,
  disabled,
  dynamicTypeSize,
  font,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import type { ReactNode } from "react";
import { View } from "react-native";

import { tokenColor } from "@/theme/token-vars";

import type { GlassButtonProps } from "./glass-button-props";
import { buttonLook } from "./system-glass";

/**
 * The app's button as SwiftUI's own (prompts/mobile-native-segmented-switch.md,
 * part 2, decision 12): `.glass` at rest, `.glassProminent` for the primary
 * call to action and a toggle that is on, `bordered` styles before iOS 26.
 * The prominent fill takes the neutral `color-secondary`, never the system
 * blue or a solid white; a personal score's trigger stays glass with its
 * label in the personal cyan, as the cyan rim marked it before; a
 * destructive button the destructive role. `large` keeps it at least 44pt
 * tall (AGENTS.md section 3), and the label stops growing at
 * `accessibility1`, as the pill cap did. An icon stays React Native (the
 * app's SVG marks) inside `RNHostView`, hidden from screen readers since the
 * label names it.
 */
export function NativeGlassButton({
  label,
  onPress,
  accessibilityLabel: spoken,
  variant = "glass",
  pressed,
  disabled: off,
  busy,
  icon,
  iconAfter,
  score,
}: GlassButtonProps) {
  const prominent = variant === "primary" || Boolean(pressed);
  const fill = score
    ? tokenColor("color-score-personal")
    : prominent
      ? tokenColor("color-secondary")
      : null;
  return (
    <Host colorScheme="dark" matchContents>
      <Button
        role={variant === "destructive" ? "destructive" : undefined}
        onPress={onPress}
        modifiers={[
          buttonStyle(buttonLook(prominent)),
          controlSize("large"),
          dynamicTypeSize({ max: "accessibility1" }),
          ...(fill ? [tint(fill)] : []),
          disabled(Boolean(off || busy)),
          accessibilityLabel(spoken ?? label),
          ...(pressed ? [accessibilityAddTraits(["isSelected"])] : []),
        ]}
      >
        <HStack spacing={8}>
          {busy ? <ProgressView /> : null}
          {icon && !iconAfter ? <Icon>{icon}</Icon> : null}
          <Text modifiers={[font({ weight: "semibold" })]}>{label}</Text>
          {icon && iconAfter ? <Icon>{icon}</Icon> : null}
        </HStack>
      </Button>
    </Host>
  );
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <RNHostView matchContents>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
      >
        {children}
      </View>
    </RNHostView>
  );
}
