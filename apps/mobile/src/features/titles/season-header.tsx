import { Image } from "expo-image";
import { View } from "react-native";
import { SEASON_HEADER_POSTER_WIDTH, sizedImageUri } from "@/lib/images";
import { Kicker, Text } from "@/ui/text";
import { lengthToken } from "@/ui/theme/token-vars";

/**
 * The season's header under the solid stack header (feature 29, slice 2,
 * decision 9): the season poster beside the show's name as a kicker, the
 * season name and its meta. TMDB seasons have no backdrop, so there is none.
 * A missing poster leaves the words alone, never an empty box (AGENTS.md
 * section 3).
 */
export function SeasonHeader({
  showName,
  name,
  posterUrl,
  meta,
}: {
  showName: string;
  name: string;
  posterUrl: string | null;
  meta: string[];
}) {
  const radius = lengthToken("radius-lg");
  return (
    <View className="flex-row items-center gap-4">
      {posterUrl ? (
        <View style={{ width: SEASON_HEADER_POSTER_WIDTH, aspectRatio: 2 / 3 }}>
          <Image
            source={{
              uri: sizedImageUri(posterUrl, SEASON_HEADER_POSTER_WIDTH),
            }}
            accessibilityLabel={`${name} poster`}
            contentFit="cover"
            style={{ flex: 1, borderRadius: radius }}
          />
        </View>
      ) : null}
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
