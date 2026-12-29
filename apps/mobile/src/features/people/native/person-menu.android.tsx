import { DropdownMenu, Host, Icon, IconButton } from "@expo/ui/jetpack-compose";
import { useRecyclingState } from "@shopify/flash-list";

import { MATERIAL_ICONS } from "@/ui/icons";
import { ComposeMenuItems } from "@/ui/native/compose-menu-items";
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
          <ComposeMenuItems items={items} onClose={() => setOpen(false)} />
        </DropdownMenu.Items>
      </DropdownMenu>
    </Host>
  );
}
