import {
  Button,
  Divider,
  Host,
  HStack,
  Image,
  ProgressView,
  RNHostView,
  Spacer,
  Text,
  VStack,
} from "@expo/ui/swift-ui";
import {
  accessibilityAddTraits,
  accessibilityLabel,
  background,
  buttonStyle,
  font,
  foregroundStyle,
  frame,
  padding,
  shapes,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { Fragment } from "react";

import { lengthToken, tokenColor } from "@/ui/theme/token-vars";

import type { SeasonRowItem } from "./season-rows-props";

const SECONDARY = { type: "hierarchical", style: "secondary" } as const;

/**
 * A show's seasons as one inset group of native rows
 * (prompts/mobile-native-controls-part-3.md at v0.0.105, decision 18): the poster
 * thumbnail (React Native, so the app's image cache and missing image plate
 * stay), the name with its air year and episode count, your season rating
 * in the personal cyan, and the system chevron. The show screen stays a
 * React Native scroll view, so the group is sized to its rows rather than
 * scrolling on its own. Each row is one button, read as one sentence.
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
      <VStack
        spacing={0}
        modifiers={[
          background(
            tokenColor("color-grouped"),
            shapes.roundedRectangle({
              cornerRadius: lengthToken("radius-panel"),
              roundedCornerStyle: "continuous",
            }),
          ),
        ]}
      >
        {rows.map((row, index) => (
          <Fragment key={row.key}>
            {index > 0 ? (
              <Divider modifiers={[padding({ leading: 72 })]} />
            ) : null}
            <Button
              onPress={row.onPress}
              modifiers={[
                buttonStyle("plain"),
                accessibilityLabel(row.spokenLabel),
                accessibilityAddTraits(["isButton"]),
              ]}
            >
              <HStack
                spacing={12}
                modifiers={[
                  padding({ horizontal: 12, vertical: 8 }),
                  frame({ minHeight: 44 }),
                ]}
              >
                <RNHostView matchContents>{row.poster}</RNHostView>
                <VStack alignment="leading" spacing={4}>
                  <HStack spacing={8}>
                    <Text modifiers={[font({ textStyle: "headline" })]}>
                      {row.name}
                    </Text>
                    {row.progress ? (
                      <Text
                        modifiers={[
                          font({ textStyle: "footnote" }),
                          foregroundStyle(SECONDARY),
                        ]}
                      >
                        {row.progress.count}
                      </Text>
                    ) : null}
                  </HStack>
                  {row.meta ? (
                    <Text
                      modifiers={[
                        font({ textStyle: "subheadline" }),
                        foregroundStyle(SECONDARY),
                      ]}
                    >
                      {row.meta}
                    </Text>
                  ) : null}
                  {row.progress?.share != null ? (
                    // A linear bar fills the row's free width, so the
                    // Spacer is left out while it shows.
                    <ProgressView
                      value={row.progress.share}
                      modifiers={[tint(tokenColor("color-foreground"))]}
                    />
                  ) : null}
                </VStack>
                {row.progress?.share != null ? null : <Spacer />}
                {row.rating ? (
                  <HStack spacing={4}>
                    <Image
                      systemName="star.fill"
                      size={12}
                      color={tokenColor("color-score-personal")}
                    />
                    <Text
                      modifiers={[
                        font({ textStyle: "subheadline", weight: "semibold" }),
                        foregroundStyle(tokenColor("color-score-personal")),
                      ]}
                    >
                      {row.rating}
                    </Text>
                  </HStack>
                ) : null}
                <Image
                  systemName="chevron.right"
                  size={13}
                  color={tokenColor("color-text-secondary")}
                />
              </HStack>
            </Button>
          </Fragment>
        ))}
      </VStack>
    </Host>
  );
}
