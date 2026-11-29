import {
  Button,
  Host,
  LoadingIndicator,
  OutlinedButton,
  RNHostView,
  Row,
  Text,
} from "@expo/ui/jetpack-compose";
import { semantics } from "@expo/ui/jetpack-compose/modifiers";
import type { ReactNode } from "react";
import { View } from "react-native";

import { tokenColor } from "@/theme/token-vars";

import type { GlassButtonProps } from "./glass-button-props";

/**
 * The app's button on Android, Material 3's own
 * (prompts/mobile-native-segmented-switch.md, part 2, decision 12): a filled
 * button in the neutral `color-secondary` for the primary call to action and
 * a toggle that is on, the personal cyan for a score, an outlined button
 * otherwise, the destructive token's text for a destructive one. Material
 * keeps the touch area at least 48dp.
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
  const filled = variant === "primary" || Boolean(pressed) || Boolean(score);
  const enabled = !(off || busy);
  const content = (
    <Row verticalAlignment="center" horizontalArrangement={{ spacedBy: 8 }}>
      {busy ? <LoadingIndicator /> : null}
      {icon && !iconAfter ? <Icon>{icon}</Icon> : null}
      <Text>{label}</Text>
      {icon && iconAfter ? <Icon>{icon}</Icon> : null}
    </Row>
  );
  const modifiers = spoken ? [semantics({ contentDescription: spoken })] : [];
  return (
    <Host colorScheme="dark" matchContents>
      {filled ? (
        <Button
          enabled={enabled}
          onClick={onPress}
          colors={{
            containerColor: tokenColor(
              score ? "color-score-personal" : "color-secondary",
            ),
            contentColor: tokenColor(
              score ? "color-text-on-personal" : "color-foreground",
            ),
          }}
          modifiers={modifiers}
        >
          {content}
        </Button>
      ) : (
        <OutlinedButton
          enabled={enabled}
          onClick={onPress}
          colors={{
            contentColor: tokenColor(
              variant === "destructive"
                ? "color-destructive"
                : "color-foreground",
            ),
          }}
          modifiers={modifiers}
        >
          {content}
        </OutlinedButton>
      )}
    </Host>
  );
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <RNHostView matchContents>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {children}
      </View>
    </RNHostView>
  );
}
