import {
  Button,
  Host,
  HStack,
  Image,
  ProgressView,
  RNHostView,
  Text,
} from "@expo/ui/swift-ui";
import {
  accessibilityAddTraits,
  accessibilityHint,
  accessibilityLabel,
  buttonStyle,
  controlSize,
  disabled,
  dynamicTypeSize,
  font,
  frame,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import type { ReactNode } from "react";

import { tokenColor } from "@/ui/theme/token-vars";

import { DecorativeIcon } from "./decorative-icon";
import type { PlatformButtonProps } from "./platform-button-props";
import { buttonLook } from "./system-glass";

/**
 * The app's button as SwiftUI's own (prompts/mobile-native-segmented-switch.md at v0.0.105,
 * part 2, decision 12): `.glass` at rest, `.glassProminent` for the primary
 * call to action and a toggle that is on, `bordered` styles before iOS 26.
 * The prominent fill takes the neutral `color-secondary`, never the system
 * blue or a solid white; a personal score's trigger stays glass with its
 * label in the personal cyan, as the cyan rim marked it before; a
 * destructive button the destructive role; a link is borderless in the link
 * colour with the outward arrow and the link trait
 * (prompts/mobile-native-controls-part-3.md at v0.0.105, decision 20). `large` keeps it at least 44pt
 * tall (AGENTS.md section 3), and the label stops growing at
 * `accessibility1`, as the pill cap did. An icon stays React Native (the
 * app's SVG marks) inside `RNHostView`, hidden from screen readers since the
 * label names it. Named for what it is on both platforms (glass on iOS,
 * Material on Android), and imported from here directly, with no
 * pass-through component (prompts/mobile-native-controls-review-fixes.md at v0.0.105,
 * decisions 12 and 13).
 */
export function PlatformButton({
  label,
  onPress,
  accessibilityLabel: spoken,
  hint,
  variant = "glass",
  pressed,
  disabled: off,
  busy,
  icon,
  iconAfter,
  score,
  fill: stretch,
}: PlatformButtonProps) {
  const prominent = variant === "primary" || Boolean(pressed);
  const link = variant === "link";
  const fill = score
    ? tokenColor("color-score-personal")
    : prominent
      ? tokenColor("color-secondary")
      : link
        ? tokenColor("color-text-link")
        : null;
  return (
    <Host
      colorScheme="dark"
      matchContents={stretch ? { vertical: true } : true}
      style={stretch ? { flex: 1 } : undefined}
    >
      <Button
        role={variant === "destructive" ? "destructive" : undefined}
        onPress={onPress}
        modifiers={[
          buttonStyle(link ? "borderless" : buttonLook(prominent)),
          controlSize("large"),
          dynamicTypeSize({ max: "accessibility1" }),
          ...(fill ? [tint(fill)] : []),
          disabled(Boolean(off || busy)),
          accessibilityLabel(spoken ?? label),
          ...(hint ? [accessibilityHint(hint)] : []),
          ...(pressed ? [accessibilityAddTraits(["isSelected"])] : []),
          ...(link ? [accessibilityAddTraits(["isLink"])] : []),
        ]}
      >
        <HStack
          spacing={8}
          modifiers={stretch ? [frame({ maxWidth: 10000 })] : []}
        >
          {busy ? <ProgressView /> : null}
          {icon && !iconAfter ? <Icon>{icon}</Icon> : null}
          <Text modifiers={[font({ weight: "semibold" })]}>{label}</Text>
          {icon && iconAfter ? <Icon>{icon}</Icon> : null}
          {link ? <Image systemName="arrow.up.right" size={13} /> : null}
        </HStack>
      </Button>
    </Host>
  );
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <RNHostView matchContents>
      <DecorativeIcon>{children}</DecorativeIcon>
    </RNHostView>
  );
}
