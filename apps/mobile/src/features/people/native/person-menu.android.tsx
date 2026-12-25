import {
  DropdownMenu,
  DropdownMenuItem,
  Host,
  Icon,
  IconButton,
  Text,
} from "@expo/ui/jetpack-compose";
import { useRecyclingState } from "@shopify/flash-list";

import { MATERIAL_ICONS } from "@/ui/icons";
import { tokenColor } from "@/ui/theme/token-vars";

import type { PersonMenuProps } from "./person-menu-props";

/**
 * The "..." button on a list row on Android (spec 0047, AC-2), Material's icon
 * button with its dropdown menu, as the card menu is drawn. Whether it is open
 * belongs to the person, since the list reuses its rows. Picking an item closes
 * the menu first, so the question never opens under it.
 *
 * Governed by apps/mobile/AGENTS.md, Styling.
 */
export function PersonMenu({ label, personId, items }: PersonMenuProps) {
  const [open, setOpen] = useRecyclingState(false, [personId]);
  return (
    <Host colorScheme="dark" matchContents>
      <DropdownMenu
        expanded={open}
        onDismissRequest={() => setOpen(false)}
        color={tokenColor("color-popover")}
      >
        <DropdownMenu.Trigger>
          <IconButton onClick={() => setOpen(true)}>
            <Icon
              source={MATERIAL_ICONS.moreVert}
              size={24}
              tint={tokenColor("color-foreground")}
              contentDescription={label}
            />
          </IconButton>
        </DropdownMenu.Trigger>
        <DropdownMenu.Items>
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
                setOpen(false);
                item.onPress();
              }}
            >
              <DropdownMenuItem.Text>
                <Text>{item.title}</Text>
              </DropdownMenuItem.Text>
            </DropdownMenuItem>
          ))}
        </DropdownMenu.Items>
      </DropdownMenu>
    </Host>
  );
}
