import {
  Button,
  Card,
  Column,
  Host,
  RNHostView,
  Text,
} from "@expo/ui/jetpack-compose";
import { fillMaxWidth, padding } from "@expo/ui/jetpack-compose/modifiers";

import {
  InboxIcon,
  TriangleAlertIcon,
  UserRoundIcon,
} from "@/components/icons";
import { tokenColor } from "@/theme/token-vars";

import { DecorativeIcon } from "./decorative-icon";
import type { StatePanelViewProps } from "./state-panel-props";

/** Each tone's icon, as the web's `StatePanel`. */
const ICONS = {
  empty: InboxIcon,
  error: TriangleAlertIcon,
  "signed-out": UserRoundIcon,
} as const;

/**
 * Material's card draws on every supported Android version.
 * Governed by apps/mobile/AGENTS.md, Styling.
 */
export function nativeStatePanelAvailable(): boolean {
  return true;
}

/**
 * An empty, error or signed out state on Android as a Material card
 * (prompts/mobile-native-state-panel.md at v0.0.105, decision 4): the tone's icon, the
 * title, one line and a filled button in the app's neutral tokens. Material
 * keeps the button's touch area at least 48dp.
 *
 * Governed by apps/mobile/AGENTS.md, Styling.
 */
export function NativeStatePanel({
  tone,
  title,
  description,
  action,
}: StatePanelViewProps) {
  const Icon = ICONS[tone];
  return (
    <Host colorScheme="dark" matchContents={{ vertical: true }}>
      <Card
        colors={{ containerColor: tokenColor("color-card") }}
        modifiers={[fillMaxWidth()]}
      >
        <Column
          horizontalAlignment="center"
          verticalArrangement={{ spacedBy: 12 }}
          modifiers={[fillMaxWidth(), padding(24, 32, 24, 32)]}
        >
          <RNHostView matchContents>
            <DecorativeIcon>
              <Icon size={32} color={tokenColor("color-muted-foreground")} />
            </DecorativeIcon>
          </RNHostView>
          <Text style={{ typography: "titleMedium", fontWeight: "bold" }}>
            {title}
          </Text>
          {description ? (
            <Text color={tokenColor("color-text-secondary")}>
              {description}
            </Text>
          ) : null}
          {action ? (
            <Button
              onClick={action.onPress}
              colors={{
                containerColor: tokenColor("color-secondary"),
                contentColor: tokenColor("color-foreground"),
              }}
            >
              <Text>{action.label}</Text>
            </Button>
          ) : null}
        </Column>
      </Card>
    </Host>
  );
}
