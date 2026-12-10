import { View } from "react-native";
import { SeasonPoster } from "@/features/titles/season-poster";
import { SEASON_HEADER_POSTER_WIDTH } from "@/lib/images";
import { Kicker, Text } from "@/ui/text";

/**
 * The season's header under the solid stack header (feature 29, slice 2,
 * decision 9): the season poster beside the show's name as a kicker, the
 * season name and its meta. TMDB seasons have no backdrop, so there is none.
 * A missing poster shows the season list's `SeasonPlate` through the same `SeasonPoster`,
 * so the season looks the same in both places (AGENTS.md section 3,
 * missing-image state; prompts/mobile-verify-findings.md, decision 2).
 */
export function SeasonHeader({
  showName,
  name,
  seasonNumber,
  posterUrl,
  meta,
}: {
  showName: string;
  name: string;
  seasonNumber: number;
  posterUrl: string | null;
  meta: string[];
}) {
  return (
    <View className="flex-row items-center gap-4">
      <SeasonPoster
        posterUrl={posterUrl}
        seasonNumber={seasonNumber}
        width={SEASON_HEADER_POSTER_WIDTH}
        label={`${name} poster`}
      />
      <View className="flex-1 gap-1">
        <Kicker>{showName}</Kicker>
        <Text
          accessibilityRole="header"
          className="text-2xl font-bold leading-tight text-foreground"
        >
          {name}
        </Text>
        {meta.length > 0 ? (
          <Text className="text-text-secondary">{meta.join(" · ")}</Text>
        ) : null}
      </View>
    </View>
  );
}
