import {
  Host,
  SegmentedButton,
  SingleChoiceSegmentedButtonRow,
  Text,
} from "@expo/ui/jetpack-compose";
import { fillMaxWidth } from "@expo/ui/jetpack-compose/modifiers";

import { tokenColor } from "@/theme/token-vars";

import { MEDIA_OPTIONS, type MediaSegmentsProps } from "./media-options";

/**
 * The Android switch, Material 3's single choice segmented buttons
 * (prompts/mobile-native-segmented-switch.md, decisions 1, 2 and 5): text
 * segments in the app's neutral tokens, never the primary cyan. Compose
 * keeps each button's touch area at least 48dp, above the 44pt rule.
 */
export function MediaSegments({ value, onChange }: MediaSegmentsProps) {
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
      <SingleChoiceSegmentedButtonRow modifiers={[fillMaxWidth()]}>
        {MEDIA_OPTIONS.map((option) => (
          <SegmentedButton
            key={option.type}
            selected={option.type === value}
            onClick={() => {
              if (option.type !== value) onChange(option.type);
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
