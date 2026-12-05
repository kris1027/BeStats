import { CLEAR_RATING_LABEL } from "@bestats/core/tracking/messages";
import {
  BottomSheet,
  Button,
  Grid,
  Host,
  HStack,
  Spacer,
  Text,
  VStack,
} from "@expo/ui/swift-ui";
import {
  accessibilityAddTraits,
  accessibilityLabel,
  buttonStyle,
  controlSize,
  disabled,
  dynamicTypeSize,
  font,
  foregroundStyle,
  frame,
  padding,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { NATIVE_COPY } from "@/ui/native/native-copy";
import { buttonLook } from "@/ui/native/system-glass";
import { tokenColor } from "@/ui/theme/token-vars";
import {
  clearRatingLabel,
  SCORES,
  type ScoreSheetProps,
  scoreLabel,
} from "./score-sheet-props";

const ROWS = [SCORES.slice(0, 5), SCORES.slice(5)];

/**
 * The web's score popover as the system's own sheet on iOS
 * (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 8; first
 * built in prompts/mobile-title-tracking.md at v0.0.105, decision 4): "Your score", the
 * 1 to 10 grid of system buttons with the current score prominent in the
 * personal cyan, and Clear rating (core's `CLEAR_RATING_LABEL`). The sheet,
 * its drag to dismiss, dimming and Liquid Glass are the system's. Every
 * button names what it scores, so it is never read as TMDB's or IGDB's
 * rating (AGENTS.md sections 3 and 9).
 */
export function ScoreSheet({
  visible,
  title,
  rating,
  onPick,
  onClear,
  onClose,
  unavailableNote,
}: ScoreSheetProps) {
  const locked = Boolean(unavailableNote);
  return (
    <Host
      colorScheme="dark"
      style={{ position: "absolute", width: 0, height: 0 }}
    >
      <BottomSheet
        isPresented={visible}
        onIsPresentedChange={(presented) => {
          if (!presented) onClose();
        }}
        fitToContents
      >
        <VStack
          alignment="leading"
          spacing={16}
          modifiers={[padding({ horizontal: 20, top: 24, bottom: 16 })]}
        >
          <HStack>
            <Text
              modifiers={[
                font({ textStyle: "title2", weight: "bold" }),
                accessibilityAddTraits(["isHeader"]),
              ]}
            >
              {NATIVE_COPY.yourScore}
            </Text>
            <Spacer />
            <Button
              label={NATIVE_COPY.done}
              onPress={onClose}
              modifiers={[buttonStyle(buttonLook(false)), controlSize("large")]}
            />
          </HStack>
          {unavailableNote ? (
            <Text
              modifiers={[
                foregroundStyle({ type: "hierarchical", style: "secondary" }),
              ]}
            >
              {unavailableNote}
            </Text>
          ) : null}
          <Grid
            horizontalSpacing={8}
            verticalSpacing={8}
            // Fixed height buttons: the digits grow, then stop where five
            // still fit a row (apps/mobile/AGENTS.md, Styling).
            modifiers={[dynamicTypeSize({ max: "accessibility1" })]}
          >
            {ROWS.map((row) => (
              <Grid.Row key={row[0]}>
                {row.map((value) => {
                  const picked = rating === value;
                  return (
                    <Button
                      key={value}
                      onPress={() => onPick(value)}
                      modifiers={[
                        buttonStyle(buttonLook(picked)),
                        controlSize("large"),
                        ...(picked
                          ? [
                              tint(tokenColor("color-score-personal")),
                              foregroundStyle(
                                tokenColor("color-text-on-personal"),
                              ),
                              accessibilityAddTraits(["isSelected"]),
                            ]
                          : []),
                        disabled(locked),
                        accessibilityLabel(scoreLabel(title, value)),
                      ]}
                    >
                      <Text
                        modifiers={[
                          font({ textStyle: "headline" }),
                          frame({
                            maxWidth: Number.POSITIVE_INFINITY,
                            minHeight: 32,
                          }),
                        ]}
                      >
                        {String(value)}
                      </Text>
                    </Button>
                  );
                })}
              </Grid.Row>
            ))}
          </Grid>
          {rating !== null ? (
            <Button
              label={CLEAR_RATING_LABEL}
              onPress={onClear}
              modifiers={[
                buttonStyle(buttonLook(false)),
                controlSize("large"),
                accessibilityLabel(clearRatingLabel(title)),
              ]}
            />
          ) : null}
        </VStack>
      </BottomSheet>
    </Host>
  );
}
