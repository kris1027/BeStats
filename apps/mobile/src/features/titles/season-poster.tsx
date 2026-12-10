import { Image } from "expo-image";
import { View } from "react-native";
import { SeasonPlate } from "@/features/titles/season-plate";
import { sizedImageUri } from "@/lib/images";
import { lengthToken } from "@/ui/theme/token-vars";

/**
 * A season's poster at `width`, or its `SeasonPlate` when TMDB has none, so
 * a missing image never leaves a gap (AGENTS.md section 3, missing-image
 * state). The show's season list and the season's own header both draw it,
 * so the two never drift apart in size or corner (scope M9). `label` names
 * the poster for screen readers where nothing beside it already does.
 */
export function SeasonPoster({
  posterUrl,
  seasonNumber,
  width,
  label,
}: {
  posterUrl: string | null;
  seasonNumber: number;
  width: number;
  label?: string;
}) {
  if (!posterUrl) {
    return <SeasonPlate seasonNumber={seasonNumber} width={width} />;
  }
  return (
    <View style={{ width, aspectRatio: 2 / 3 }}>
      <Image
        source={{ uri: sizedImageUri(posterUrl, width) }}
        accessibilityLabel={label}
        contentFit="cover"
        style={{ flex: 1, borderRadius: lengthToken("radius-lg") }}
      />
    </View>
  );
}
