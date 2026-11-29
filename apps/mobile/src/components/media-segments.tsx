import type { LibraryType } from "@bestats/core/catalog/media-type";
import { Host, Picker, Text } from "@expo/ui/swift-ui";
import {
  controlSize,
  dynamicTypeSize,
  pickerStyle,
  tag,
} from "@expo/ui/swift-ui/modifiers";

import { MEDIA_OPTIONS, type MediaSegmentsProps } from "./media-options";

/**
 * The iOS switch, SwiftUI's own segmented `Picker`
 * (prompts/mobile-native-segmented-switch.md, decisions 1 to 6): text
 * segments, the system's colours, motion, drag and Liquid Glass. Its
 * `extraLarge` size keeps each segment at least 44pt tall (AGENTS.md
 * section 3), and Dynamic Type stops at `accessibility1` so three labels
 * still fit one line. The width is the bar's: a segmented picker collapses
 * under a horizontal `matchContents`.
 */
export function MediaSegments({ value, onChange }: MediaSegmentsProps) {
  return (
    <Host
      colorScheme="dark"
      matchContents={{ vertical: true }}
      style={{ width: "100%" }}
    >
      <Picker<LibraryType>
        label="Media type"
        selection={value}
        onSelectionChange={onChange}
        modifiers={[
          pickerStyle("segmented"),
          controlSize("extraLarge"),
          dynamicTypeSize({ max: "accessibility1" }),
        ]}
      >
        {MEDIA_OPTIONS.map((option) => (
          <Text key={option.type} modifiers={[tag(option.type)]}>
            {option.label}
          </Text>
        ))}
      </Picker>
    </Host>
  );
}
