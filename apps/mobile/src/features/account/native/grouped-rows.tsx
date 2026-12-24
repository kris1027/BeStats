import {
  Button,
  HStack,
  Image,
  Section,
  Spacer,
  Text,
} from "@expo/ui/swift-ui";
import {
  accessibilityAddTraits,
  accessibilityHint,
  accessibilityLabel,
  foregroundStyle,
} from "@expo/ui/swift-ui/modifiers";

import { tokenColor } from "@/ui/theme/token-vars";

import type { GroupedRow } from "./grouped-rows-props";

/**
 * A section of rows that open a screen or a page inside a SwiftUI `Form`,
 * with the system's chevron, or an outward arrow for a page in the browser
 * (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 11). Account
 * and About share it, as they shared `ChevronRow`.
 *
 * Governed by apps/mobile/AGENTS.md, Styling.
 */
export function Rows({ rows }: { rows: readonly GroupedRow[] }) {
  return (
    <Section>
      {rows.map((row) => (
        <Button
          key={row.label}
          onPress={row.onPress}
          modifiers={[
            accessibilityLabel(row.spoken ?? row.label),
            ...(row.hint ? [accessibilityHint(row.hint)] : []),
            ...(row.role === "link"
              ? [accessibilityAddTraits(["isLink"])]
              : []),
          ]}
        >
          <HStack>
            <Text
              modifiers={[
                foregroundStyle(
                  tokenColor(
                    row.tone === "destructive"
                      ? "color-destructive"
                      : "color-foreground",
                  ),
                ),
              ]}
            >
              {row.label}
            </Text>
            <Spacer />
            {row.value ? (
              <Text
                modifiers={[
                  foregroundStyle(tokenColor("color-text-secondary")),
                ]}
              >
                {row.value}
              </Text>
            ) : null}
            <Image
              systemName={
                row.role === "link" ? "arrow.up.right" : "chevron.right"
              }
              color={tokenColor("color-text-secondary")}
            />
          </HStack>
        </Button>
      ))}
    </Section>
  );
}
