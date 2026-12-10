import { seasonCode } from "@bestats/core/tracking/messages";
import { View } from "react-native";
import { Text } from "@/ui/text";

/**
 * The stand in for a season with no TMDB poster: a bordered tile with its
 * code ("S03"), so a missing image never leaves a gap (AGENTS.md section 3,
 * missing-image state) and the season list and the season's own header
 * draw the same thing (prompts/mobile-verify-findings.md, decision 2). It
 * is decorative: the name beside it already says which season it is.
 */
export function SeasonPlate({
  seasonNumber,
  width,
}: {
  seasonNumber: number;
  width: number;
}) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="items-center justify-center rounded-lg border border-border bg-card"
      style={{ width, aspectRatio: 2 / 3 }}
    >
      <Text className="text-xs text-muted-foreground">
        {seasonCode(seasonNumber)}
      </Text>
    </View>
  );
}
