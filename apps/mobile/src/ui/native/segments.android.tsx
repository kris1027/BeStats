import {
  Host,
  SegmentedButton,
  SingleChoiceSegmentedButtonRow,
  Text,
} from "@expo/ui/jetpack-compose";
import { fillMaxWidth, semantics } from "@expo/ui/jetpack-compose/modifiers";

import { tokenColor } from "@/ui/theme/token-vars";

import type { SegmentsProps } from "./segment-options";

/**
 * The Android segmented control, Material 3's single choice segmented
 * buttons (prompts/mobile-native-segmented-switch.md at v0.0.105, part 1 decisions 1, 2
 * and 5): text segments in the app's neutral tokens, never the primary
 * cyan. Compose keeps each button's touch area at least 48dp, above the
 * 44pt rule (AGENTS.md section 3). The row carries the group's name, as
 * the iOS picker's label does, so TalkBack names what the choice is.
 */
export function Segments<T extends string>({
  label,
  options,
  value,
  onChange,
}: SegmentsProps<T>) {
  const colors = {
    activeContainerColor: tokenColor("color-secondary"),
    activeContentColor: tokenColor("color-foreground"),
    inactiveContainerColor: tokenColor("color-background"),
    inactiveContentColor: tokenColor("color-foreground"),
    activeBorderColor: tokenColor("color-border"),
    inactiveBorderColor: tokenColor("color-border"),
  };
  return (
    <Host
      colorScheme="dark"
      matchContents={{ vertical: true }}
      style={{ width: "100%" }}
    >
      <SingleChoiceSegmentedButtonRow
        modifiers={[fillMaxWidth(), semantics({ contentDescription: label })]}
      >
        {options.map((option) => (
          <SegmentedButton
            key={option.value}
            selected={option.value === value}
            onClick={() => {
              if (option.value !== value) onChange(option.value);
            }}
            colors={colors}
          >
            <SegmentedButton.Label>
              <Text>{option.label}</Text>
            </SegmentedButton.Label>
          </SegmentedButton>
        ))}
      </SingleChoiceSegmentedButtonRow>
    </Host>
  );
}
