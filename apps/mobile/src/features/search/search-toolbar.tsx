import { Stack } from "expo-router";
import { Platform } from "react-native";
import { MATERIAL_ICONS } from "@/ui/icons";
import { NATIVE_COPY } from "@/ui/native/native-copy";

/**
 * Search's Filters button in the native header (spec 0041, AC-5), its own file
 * so the screen stays within its line limit (apps/mobile/AGENTS.md, Files).
 *
 * iOS shows words, not an icon, so the count shows: the toolbar's own badge
 * and spoken name did not follow a change on iOS 27. Android's toolbar draws
 * only an icon button and drops one without an image, so there Filters is
 * Material's filter icon with the count in a badge, read as "Filters, 2".
 */
export function SearchToolbar({
  count,
  onPress,
}: {
  count: number;
  onPress: () => void;
}) {
  const label =
    count > 0 ? `${NATIVE_COPY.filters} (${count})` : NATIVE_COPY.filters;
  const android = Platform.OS === "android";
  return (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Button
        accessibilityLabel={android ? NATIVE_COPY.filters : label}
        onPress={onPress}
      >
        {/* An array, not a fragment: the toolbar finds its icon and badge
            among its direct children, and a fragment hides them. */}
        {android ? (
          [
            <Stack.Toolbar.Icon key="icon" src={MATERIAL_ICONS.filterList} />,
            count > 0 ? (
              <Stack.Toolbar.Badge key="badge">
                {String(count)}
              </Stack.Toolbar.Badge>
            ) : null,
          ]
        ) : (
          <Stack.Toolbar.Label>{label}</Stack.Toolbar.Label>
        )}
      </Stack.Toolbar.Button>
    </Stack.Toolbar>
  );
}
