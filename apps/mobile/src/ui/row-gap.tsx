import { View } from "react-native";

/**
 * The side padding of a horizontal row (`px-4`). FlashList takes plain
 * styles and padding only, so the rows that used `gap-3 px-4` class names
 * carry this and `RowGap` (scope M7).
 */
export const ROW_CONTENT_STYLE = { paddingHorizontal: 16 } as const;

/** The 12 point space between a horizontal row's cards (`gap-3`). */
export function RowGap() {
  return <View style={{ width: 12 }} />;
}
