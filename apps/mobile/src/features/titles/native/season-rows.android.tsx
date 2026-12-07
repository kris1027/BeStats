import {
  Card,
  Column,
  HorizontalDivider,
  Host,
  ListItem,
  RNHostView,
  Text,
} from "@expo/ui/jetpack-compose";
import {
  clickable,
  fillMaxWidth,
  semantics,
} from "@expo/ui/jetpack-compose/modifiers";
import { Fragment } from "react";

import { tokenColor } from "@/ui/theme/token-vars";

import type { SeasonRowItem } from "./season-rows-props";

/**
 * A show's seasons on Android as Material list items in one card
 * (prompts/mobile-native-controls-part-3.md at v0.0.105, decision 18): the poster as
 * the leading content, the name with its meta line, and your season rating
 * in the personal cyan as the trailing content.
 *
 * Governed by apps/mobile/AGENTS.md, Files.
 */
export function SeasonRows({ rows }: { rows: readonly SeasonRowItem[] }) {
  return (
    <Host
      colorScheme="dark"
      matchContents={{ vertical: true }}
      style={{ width: "100%" }}
    >
      <Card
        colors={{ containerColor: tokenColor("color-grouped") }}
        modifiers={[fillMaxWidth()]}
      >
        <Column>
          {rows.map((row, index) => (
            <Fragment key={row.key}>
              {index > 0 ? <HorizontalDivider /> : null}
              <ListItem
                colors={{ containerColor: tokenColor("color-grouped") }}
                modifiers={[
                  clickable(row.onPress),
                  semantics({ contentDescription: row.spokenLabel }),
                ]}
              >
                <ListItem.HeadlineContent>
                  <Text>{row.name}</Text>
                </ListItem.HeadlineContent>
                {row.meta ? (
                  <ListItem.SupportingContent>
                    <Text color={tokenColor("color-text-secondary")}>
                      {row.meta}
                    </Text>
                  </ListItem.SupportingContent>
                ) : null}
                <ListItem.LeadingContent>
                  <RNHostView matchContents>{row.poster}</RNHostView>
                </ListItem.LeadingContent>
                {row.rating ? (
                  <ListItem.TrailingContent>
                    <Text color={tokenColor("color-score-personal")}>
                      {`★ ${row.rating}`}
                    </Text>
                  </ListItem.TrailingContent>
                ) : null}
              </ListItem>
            </Fragment>
          ))}
        </Column>
      </Card>
    </Host>
  );
}
