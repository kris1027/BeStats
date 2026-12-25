import { Button, Host, Image, Menu } from "@expo/ui/swift-ui";
import {
  accessibilityLabel,
  contentShape,
  disabled,
  frame,
  shapes,
} from "@expo/ui/swift-ui/modifiers";

import { tokenColor } from "@/ui/theme/token-vars";

import type { PersonMenuProps } from "./person-menu-props";

/**
 * The "..." button on a list row (spec 0047, AC-2), SwiftUI's own `Menu`, 44pt
 * each way. The system closes it, so it keeps no state for a reused row to
 * inherit. The profile's own menu is the header's, in `person-toolbar.tsx`.
 *
 * Governed by apps/mobile/AGENTS.md, Styling.
 */
export function PersonMenu({ label, items }: PersonMenuProps) {
  return (
    <Host colorScheme="dark" matchContents>
      <Menu
        label={
          <Image
            systemName="ellipsis"
            size={17}
            color={tokenColor("color-foreground")}
            modifiers={[
              frame({ width: 44, height: 44 }),
              contentShape(shapes.rectangle()),
            ]}
          />
        }
        modifiers={[accessibilityLabel(label)]}
      >
        {items.map((item) => (
          <Button
            key={item.id}
            label={item.title}
            role={item.destructive ? "destructive" : undefined}
            onPress={item.onPress}
            modifiers={[disabled(Boolean(item.disabled))]}
          />
        ))}
      </Menu>
    </Host>
  );
}
