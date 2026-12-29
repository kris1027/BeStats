import type { V1PersonProfile } from "@bestats/core/api/v1/people";
import { BLOCK_COPY } from "@bestats/core/people/follow";
import { Stack } from "expo-router";
import { Platform } from "react-native";
import { useFollowWrite } from "@/features/people/follows";
import { usePersonMenuItems } from "@/features/people/person-menu-items";
import { MATERIAL_ICONS } from "@/ui/icons";

/**
 * The "..." menu in the header of another person's profile (spec 0047, AC-1):
 * Report and Block, or Report alone once they are blocked. Your own profile has
 * none. Android's toolbar draws a menu only from an image, so there it is
 * Material's own icon.
 */
export function PersonToolbar({ profile }: { profile: V1PersonProfile }) {
  return profile.access === "self" ? null : <PersonMenuButton {...profile} />;
}

function PersonMenuButton({ access, userId, username }: V1PersonProfile) {
  const write = useFollowWrite();
  const items = usePersonMenuItems(
    { userId, username },
    access === "blocked_by_you" ? null : write,
  );
  return (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Menu
        icon={Platform.OS === "android" ? MATERIAL_ICONS.moreVert : "ellipsis"}
        accessibilityLabel={BLOCK_COPY.menuSpoken(username)}
      >
        {items.map((item) => (
          <Stack.Toolbar.MenuAction
            key={item.id}
            destructive={item.destructive}
            disabled={item.disabled}
            onPress={item.onPress}
          >
            {item.title}
          </Stack.Toolbar.MenuAction>
        ))}
      </Stack.Toolbar.Menu>
    </Stack.Toolbar>
  );
}
