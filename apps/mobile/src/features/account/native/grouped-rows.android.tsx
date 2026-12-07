import { Card, Column, ListItem, Text } from "@expo/ui/jetpack-compose";
import {
  clickable,
  fillMaxWidth,
  semantics,
} from "@expo/ui/jetpack-compose/modifiers";

import { tokenColor } from "@/ui/theme/token-vars";

import type { GroupedRow } from "./grouped-rows-props";

/**
 * A group of rows that open a screen or a page on Android, Material list
 * items on one card with a trailing chevron or outward arrow
 * (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 11). Account
 * and About share it.
 *
 * Governed by apps/mobile/AGENTS.md, Styling.
 */
export function Rows({ rows }: { rows: readonly GroupedRow[] }) {
  return (
    <Card
      colors={{ containerColor: tokenColor("color-grouped") }}
      modifiers={[fillMaxWidth()]}
    >
      <Column>
        {rows.map((row) => (
          <ListItem
            key={row.label}
            colors={{ containerColor: tokenColor("color-grouped") }}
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
              >
                {row.label}
              </Text>
            </ListItem.HeadlineContent>
            <ListItem.TrailingContent>
              <Text color={tokenColor("color-text-secondary")}>
                {row.role === "link" ? "↗" : "›"}
              </Text>
            </ListItem.TrailingContent>
          </ListItem>
        ))}
      </Column>
    </Card>
  );
}
