import { CLEAR_RATING_LABEL } from "@bestats/core/tracking/messages";
import {
  Button,
  Column,
  Host,
  ModalBottomSheet,
  OutlinedButton,
  Row,
  Spacer,
  Text,
  TextButton,
} from "@expo/ui/jetpack-compose";
import {
  fillMaxWidth,
  padding,
  selectable,
  semantics,
  weight,
} from "@expo/ui/jetpack-compose/modifiers";
import { NATIVE_COPY } from "@/ui/native/native-copy";
import { tokenColor } from "@/ui/theme/token-vars";
import {
  clearRatingLabel,
  SCORES,
  type ScoreSheetProps,
  scoreLabel,
} from "./score-sheet-props";

const ROWS = [SCORES.slice(0, 5), SCORES.slice(5)];

/**
 * The score sheet on Android, Material 3's modal bottom sheet
 * (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 8): the same
 * words and grid as iOS, the current score a filled button in the personal
 * cyan, the others outlined, in the app's tokens. Compose mounts the sheet
 * while it is in the tree, so it renders only while visible.
 *
 * Governed by apps/mobile/AGENTS.md, Files.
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
  if (!visible) return null;
  const locked = Boolean(unavailableNote);
  return (
    <Host
      colorScheme="dark"
      style={{ position: "absolute", width: 0, height: 0 }}
    >
      <ModalBottomSheet
        onDismissRequest={onClose}
        skipPartiallyExpanded
        showDragHandle
        containerColor={tokenColor("color-popover")}
        contentColor={tokenColor("color-popover-foreground")}
      >
        <Column
          verticalArrangement={{ spacedBy: 16 }}
          modifiers={[padding(20, 0, 20, 24)]}
        >
          <Row verticalAlignment="center" modifiers={[fillMaxWidth()]}>
            <Text style={{ typography: "titleLarge", fontWeight: "bold" }}>
              {NATIVE_COPY.yourScore}
            </Text>
            <Spacer modifiers={[weight(1)]} />
            <TextButton onClick={onClose}>
              <Text>{NATIVE_COPY.done}</Text>
            </TextButton>
          </Row>
          {unavailableNote ? (
            <Text color={tokenColor("color-text-secondary")}>
              {unavailableNote}
            </Text>
          ) : null}
          {ROWS.map((row) => (
            <Row
              key={row[0]}
              horizontalArrangement={{ spacedBy: 8 }}
              modifiers={[fillMaxWidth()]}
            >
              {row.map((value) => {
                // `selectable` gives TalkBack the picked state iOS reads
                // from `isSelected`; the button's own click still handles the
                // tap (spec 0041, AC-7). It has no `enabled` switch, so a
                // locked sheet leaves it off: its handler would score an
                // unaired episode past the disabled button (AC-4).
                const modifiers = locked
                  ? [weight(1)]
                  : [
                      weight(1),
                      selectable(rating === value, () => onPick(value)),
                    ];
                // The spoken name rides on the text: on the button it lands
                // beside the text, and TalkBack read both ("Score The
                // Matrix 8, 8"); a text speaks its description alone.
                const label = (
                  <Text
                    key={value}
                    modifiers={[
                      semantics({
                        contentDescription: scoreLabel(title, value),
                      }),
                    ]}
                  >{`${value}`}</Text>
                );
                return rating === value ? (
                  <Button
                    key={value}
                    enabled={!locked}
                    onClick={() => onPick(value)}
                    colors={{
                      containerColor: tokenColor("color-score-personal"),
                      contentColor: tokenColor("color-text-on-personal"),
                    }}
                    modifiers={modifiers}
                  >
                    {label}
                  </Button>
                ) : (
                  <OutlinedButton
                    key={value}
                    enabled={!locked}
                    onClick={() => onPick(value)}
                    colors={{ contentColor: tokenColor("color-foreground") }}
                    modifiers={modifiers}
                  >
                    {label}
                  </OutlinedButton>
                );
              })}
            </Row>
          ))}
          {rating !== null ? (
            <OutlinedButton
              onClick={onClear}
              colors={{ contentColor: tokenColor("color-foreground") }}
              modifiers={[fillMaxWidth()]}
            >
              <Text
                modifiers={[
                  semantics({ contentDescription: clearRatingLabel(title) }),
                ]}
              >
                {CLEAR_RATING_LABEL}
              </Text>
            </OutlinedButton>
          ) : null}
        </Column>
      </ModalBottomSheet>
    </Host>
  );
}
