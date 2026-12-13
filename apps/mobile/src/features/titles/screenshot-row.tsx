import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Pressable, View } from "react-native";
import { sizedImageUri } from "@/lib/images";
import { HorizontalRow } from "@/ui/horizontal-row";
import { lengthToken } from "@/ui/theme/token-vars";
import { SectionHeading } from "./section-heading";

/** The design's media width (prompts/media-detail-redesign.md, decision 10). */
const THUMB_WIDTH = 290;

/**
 * The web's screenshot gallery natively (prompts/mobile-title-tracking.md at v0.0.105,
 * decision 8): a horizontal row of IGDB screenshots, each opening the full
 * screen pager at its own page (`/games/{id}/screenshots`,
 * prompts/mobile-native-controls-part-3.md at v0.0.105, decision 19). Nothing renders when IGDB has none, so no empty heading
 * shows (AGENTS.md section 3).
 */
export function ScreenshotRow({
  gameId,
  name,
  urls,
}: {
  gameId: number;
  name: string;
  urls: string[];
}) {
  const router = useRouter();
  if (urls.length === 0) return null;

  return (
    <View className="gap-3">
      <SectionHeading>Screenshots</SectionHeading>
      <HorizontalRow
        data={urls}
        keyExtractor={(url) => url}
        renderItem={({ item, index }) => (
          <Pressable
            accessibilityRole="imagebutton"
            accessibilityLabel={`${name} screenshot ${index + 1} of ${urls.length}`}
            onPress={() =>
              router.push({
                pathname: "/games/[id]/screenshots",
                params: { id: String(gameId), index: String(index) },
              })
            }
          >
            <Image
              source={{ uri: sizedImageUri(item, THUMB_WIDTH) }}
              contentFit="cover"
              style={{
                width: THUMB_WIDTH,
                aspectRatio: 16 / 9,
                borderRadius: lengthToken("radius-xl"),
              }}
            />
          </Pressable>
        )}
      />
    </View>
  );
}
