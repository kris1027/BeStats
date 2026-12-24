import { Card, Column, ListItem, Text } from "@expo/ui/jetpack-compose";
import {
  clickable,
  fillMaxWidth,
  semantics,
} from "@expo/ui/jetpack-compose/modifiers";

import { GROUPED_CARD_COLORS } from "@/ui/native/grouped-card";
import { tokenColor } from "@/ui/theme/token-vars";

import type { GroupedRow } from "./grouped-rows-props";

/**
 * A group of rows that open a screen or a page on Android, Material list
 * items on one card with a trailing chevron or outward arrow
 * (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 11). Account
 * and About share it. `spoken` sits on the texts, since a description on the
 * row itself is read beside its words, not in place of them, and TalkBack would
 * say the label and the number twice (spec 0046, AC-20).
 *
 * Governed by apps/mobile/AGENTS.md, Styling.
 */
export function Rows({ rows }: { rows: readonly GroupedRow[] }) {
  return (
    <Card colors={GROUPED_CARD_COLORS} modifiers={[fillMaxWidth()]}>
      <Column>
        {rows.map((row) => (
          <ListItem
            key={row.label}
            colors={GROUPED_CARD_COLORS}
            modifiers={[
              clickable(row.onPress),
              ...(row.hint
                ? [
                    semantics({
                      contentDescription: `${row.label}. ${row.hint}`,
                    }),
                  ]
                : []),
            ]}
          >
            <ListItem.HeadlineContent>
              <Text
                color={tokenColor(
                  row.tone === "destructive"
                    ? "color-destructive"
                    : "color-foreground",
                )}
                modifiers={spokenAs(row.spoken)}
              >
                {row.label}
              </Text>
            </ListItem.HeadlineContent>
            <ListItem.TrailingContent>
              <Text
                color={tokenColor("color-text-secondary")}
                modifiers={spokenAs(row.spoken && mark(row))}
              >
                {[row.value, mark(row)].filter(Boolean).join("  ")}
              </Text>
            </ListItem.TrailingContent>
          </ListItem>
        ))}
      </Column>
    </Card>
  );
}

/** The arrow at the end: out of the app, or further in. */
const mark = (row: GroupedRow) => (row.role === "link" ? "↗" : "›");

/** Replaces what TalkBack reads for one text, when there is something to say. */
const spokenAs = (words: string | undefined) =>
  words ? [semantics({ contentDescription: words })] : undefined;
