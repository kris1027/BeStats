import {
  Card,
  Column,
  HorizontalDivider,
  Host,
  LinearProgressIndicator,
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

import { GROUPED_CARD_COLORS } from "@/ui/native/grouped-card";
import { ScoreRing } from "@/ui/score-ring";
import { tokenColor } from "@/ui/theme/token-vars";

import type { SeasonRowItem } from "./season-rows-props";

/**
 * A show's seasons on Android as Material list items in one card
 * (prompts/mobile-native-controls-part-3.md at v0.0.105, decision 18): the poster as
 * the leading content, the name with its meta line, and your season rating
 * as the app's one cyan `ScoreRing` in `RNHostView` as the trailing content
 * (prompts/score-ring-everywhere.md, decision 5).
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
      <Card colors={GROUPED_CARD_COLORS} modifiers={[fillMaxWidth()]}>
        <Column>
          {rows.map((row, index) => (
            <Fragment key={row.key}>
              {index > 0 ? <HorizontalDivider /> : null}
              <ListItem
                colors={GROUPED_CARD_COLORS}
                modifiers={[
                  clickable(row.onPress),
                  semantics({ contentDescription: row.spokenLabel }),
                ]}
              >
                <ListItem.HeadlineContent>
                  <Text>{row.name}</Text>
                </ListItem.HeadlineContent>
                {row.meta || row.progress ? (
                  <ListItem.SupportingContent>
                    <Column>
                      <Text color={tokenColor("color-text-secondary")}>
                        {[row.progress?.count, row.meta]
                          .filter(Boolean)
                          .join(" · ")}
                      </Text>
                      {row.progress?.share != null ? (
                        <LinearProgressIndicator
                          progress={row.progress.share}
                          color={tokenColor("color-foreground")}
                          trackColor={tokenColor("color-glass-plate")}
                          modifiers={[fillMaxWidth()]}
                        />
                      ) : null}
                    </Column>
                  </ListItem.SupportingContent>
                ) : null}
                <ListItem.LeadingContent>
                  <RNHostView matchContents>{row.poster}</RNHostView>
                </ListItem.LeadingContent>
                {row.rating ? (
                  <ListItem.TrailingContent>
                    <RNHostView matchContents>
                      <ScoreRing
                        value={row.rating.value}
                        tone="personal"
                        text={row.rating.text}
                        size="inline"
                      />
                    </RNHostView>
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
