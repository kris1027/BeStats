import { FlashList } from "@shopify/flash-list";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Pressable, View } from "react-native";
import { sizedImageUri } from "@/lib/images";
import { ROW_CONTENT_STYLE, RowGap } from "@/ui/row-gap";
import { Text } from "@/ui/text";

const THUMB_WIDTH = 240;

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
      <Text
        accessibilityRole="header"
        className="px-4 text-lg font-semibold text-foreground"
      >
        Screenshots
      </Text>
      <FlashList
        horizontal
        data={urls}
        keyExtractor={(url) => url}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={ROW_CONTENT_STYLE}
        ItemSeparatorComponent={RowGap}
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
                borderRadius: 12,
              }}
            />
          </Pressable>
        )}
      />
    </View>
  );
}
