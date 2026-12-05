import {
  DropdownMenu,
  DropdownMenuItem,
  Host,
  Spacer,
  Text,
} from "@expo/ui/jetpack-compose";
import { size } from "@expo/ui/jetpack-compose/modifiers";

import { tokenColor } from "@/ui/theme/token-vars";

import type { CardMenuProps } from "./card-menu-props";

/**
 * A card's long press menu on Android, Material 3's own dropdown menu
 * anchored to the card's top corner, in place of the alert Android used to
 * ask with (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 7).
 * It lists the same actions as the iOS menu, a disabled one greyed out and
 * a destructive one in the destructive token; picking one closes the menu
 * first, so a write's toast never sits under it.
 *
 * Governed by apps/mobile/AGENTS.md, Files.
 */
export function CardMenu({ actions, expanded, onDismiss }: CardMenuProps) {
  return (
    <Host
      colorScheme="dark"
      matchContents
      pointerEvents="box-none"
      style={{ position: "absolute", top: 8, left: 8 }}
    >
      <DropdownMenu
        expanded={expanded}
        onDismissRequest={onDismiss}
        color={tokenColor("color-popover")}
      >
        <DropdownMenu.Trigger>
          <Spacer modifiers={[size(1, 1)]} />
        </DropdownMenu.Trigger>
        <DropdownMenu.Items>
          {actions.map((action) => (
            <DropdownMenuItem
              key={action.id}
              enabled={!action.disabled}
              elementColors={{
                textColor: action.destructive
                  ? tokenColor("color-destructive")
                  : tokenColor("color-popover-foreground"),
                disabledTextColor: tokenColor("color-muted-foreground"),
              }}
              onClick={() => {
                onDismiss();
                action.onPress();
              }}
            >
              <DropdownMenuItem.Text>
                <Text>{action.title}</Text>
              </DropdownMenuItem.Text>
            </DropdownMenuItem>
          ))}
        </DropdownMenu.Items>
      </DropdownMenu>
    </Host>
  );
}
