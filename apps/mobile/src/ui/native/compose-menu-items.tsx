import { DropdownMenuItem, Text } from "@expo/ui/jetpack-compose";

import { tokenColor } from "@/ui/theme/token-vars";

import type { MenuItem } from "./menu-item";

/**
 * The rows of a Material dropdown menu, the same on a card and on a person's
 * row: a disabled one greyed out, a destructive one in the destructive token.
 * Picking one closes the menu first, so a question or a toast never opens under
 * it. Each menu keeps its own trigger, open state and `DropdownMenu.Items` slot.
 *
 * Compose only, so nothing but an `.android.tsx` file may import it.
 *
 * Governed by apps/mobile/AGENTS.md, Files.
 */
export function ComposeMenuItems({
  items,
  onClose,
}: {
  items: readonly MenuItem[];
  onClose: () => void;
}) {
  return (
    <>
      {items.map((item) => (
        <DropdownMenuItem
          key={item.id}
          enabled={!item.disabled}
          elementColors={{
            textColor: tokenColor(
              item.destructive
                ? "color-destructive"
                : "color-popover-foreground",
            ),
            disabledTextColor: tokenColor("color-muted-foreground"),
          }}
          onClick={() => {
            onClose();
            item.onPress();
          }}
        >
          <DropdownMenuItem.Text>
            <Text>{item.title}</Text>
          </DropdownMenuItem.Text>
        </DropdownMenuItem>
      ))}
    </>
  );
}
