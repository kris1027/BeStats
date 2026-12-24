import {
  Button,
  Host,
  LoadingIndicator,
  OutlinedButton,
  RNHostView,
  Row,
  Text,
  TextButton,
} from "@expo/ui/jetpack-compose";
import { fillMaxWidth, semantics } from "@expo/ui/jetpack-compose/modifiers";
import type { ReactNode } from "react";

import { ExternalLinkIcon } from "@/ui/icons";
import { tokenColor } from "@/ui/theme/token-vars";

import { DecorativeIcon } from "./decorative-icon";
import type { PlatformButtonProps } from "./platform-button-props";

/**
 * The app's button on Android, Material 3's own
 * (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 12): a filled
 * button in the neutral `color-secondary` for the primary call to action and
 * a toggle that is on, the personal cyan for a score, an outlined button
 * otherwise, the destructive token's text for a destructive one, and a text
 * button in the link colour with the outward arrow for a page in the
 * browser (prompts/mobile-native-controls-part-3.md at v0.0.105, decision 20). Material
 * keeps the touch area at least 48dp.
 *
 * Governed by apps/mobile/AGENTS.md, Styling.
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
  const filled = variant === "primary" || Boolean(pressed) || Boolean(score);
  const enabled = !(off || busy);
  // On the text, since a description on the button itself is read beside its
  // label, and TalkBack would say "Approve anna's request, Approve".
  const spokenAs =
    spoken || hint
      ? [
          semantics({
            // Compose has no hint of its own, so it follows the name.
            contentDescription: [spoken ?? label, hint]
              .filter(Boolean)
              .join(". "),
          }),
        ]
      : undefined;
  const content = (
    <Row verticalAlignment="center" horizontalArrangement={{ spacedBy: 8 }}>
      {busy ? <LoadingIndicator /> : null}
      {icon && !iconAfter ? <Icon>{icon}</Icon> : null}
      <Text modifiers={spokenAs}>{label}</Text>
      {icon && iconAfter ? <Icon>{icon}</Icon> : null}
    </Row>
  );
  const modifiers = stretch ? [fillMaxWidth()] : [];
  return (
    <Host
      colorScheme="dark"
      matchContents={stretch ? { vertical: true } : true}
      style={stretch ? { flex: 1 } : undefined}
    >
      {variant === "link" ? (
        <TextButton
          enabled={enabled}
          onClick={onPress}
          colors={{ contentColor: tokenColor("color-text-link") }}
          modifiers={modifiers}
        >
          <Row
            verticalAlignment="center"
            horizontalArrangement={{ spacedBy: 4 }}
          >
            <Text modifiers={spokenAs}>{label}</Text>
            <Icon>
              <ExternalLinkIcon
                size={14}
                color={tokenColor("color-text-link")}
              />
            </Icon>
          </Row>
        </TextButton>
      ) : filled ? (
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
      <DecorativeIcon>{children}</DecorativeIcon>
    </RNHostView>
  );
}
