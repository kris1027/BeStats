import { Host, Picker, Text } from "@expo/ui/swift-ui";
import {
  controlSize,
  dynamicTypeSize,
  pickerStyle,
  tag,
} from "@expo/ui/swift-ui/modifiers";

import type { SegmentsProps } from "./segment-options";

/**
 * The iOS segmented control, SwiftUI's own segmented `Picker`
 * (prompts/mobile-native-segmented-switch.md at v0.0.105, part 1 decisions 1 to 6, part
 * 2 decision 6): text segments, the system's colours, motion, drag and
 * Liquid Glass. Dynamic Type stops at `accessibility1` so every label still
 * fits one line. The width is the parent's: a segmented picker collapses
 * under a horizontal `matchContents`.
 *
 * Governed by apps/mobile/AGENTS.md, Styling.
 */
export function Segments<T extends string>({
  label,
  options,
  value,
  onChange,
  size = "regular",
}: SegmentsProps<T>) {
  return (
    <Host
      colorScheme="dark"
      matchContents={{ vertical: true }}
      style={{ width: "100%" }}
    >
      <Picker<T>
        label={label}
        selection={value}
        onSelectionChange={onChange}
        modifiers={[
          pickerStyle("segmented"),
          controlSize(size),
          dynamicTypeSize({ max: "accessibility1" }),
        ]}
      >
        {options.map((option) => (
          <Text key={option.value} modifiers={[tag(option.value)]}>
            {option.label}
          </Text>
        ))}
      </Picker>
    </Host>
  );
}
