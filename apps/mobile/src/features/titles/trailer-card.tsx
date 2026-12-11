import { youtubeWatchUrl } from "@bestats/core/catalog/trailer";
import { Image } from "expo-image";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { sizedImageUri } from "@/lib/images";
import { PlayIcon } from "@/ui/icons";
import { useOpenLink } from "@/ui/open-link";
import { Text } from "@/ui/text";
import { lengthToken, tokenColor } from "@/ui/theme/token-vars";

const PLAY = 52;
const SIDE = 16;

/** Whether a title has a trailer the card can open. */
export function hasTrailer(
  trailer: { key: string; name: string } | null | undefined,
): boolean {
  return Boolean(trailer && youtubeWatchUrl(trailer.key));
}

/**
 * The title's one trailer as a 16:9 card (prompts/media-detail-redesign.md,
 * decision 10): the title's artwork with a play glyph and the trailer's
 * name, opening YouTube through `useOpenLink`, never an embed. The catalog
 * gives one trailer and no duration, so the card shows none. With no
 * artwork the card is a plain panel with the glyph; with no trailer, nothing.
 */
export function TrailerCard({
  trailer,
  title,
  imageUrl,
}: {
  trailer: { key: string; name: string } | null | undefined;
  title: string;
  imageUrl: string | null;
}) {
  const openLink = useOpenLink();
  const width = useWindowDimensions().width - SIDE * 2;
  const url = trailer ? youtubeWatchUrl(trailer.key) : null;
  if (!trailer || url === null) return null;

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Play the ${title} trailer on YouTube`}
      onPress={() => openLink(url)}
      className="gap-2 px-4"
    >
      <View
        className="items-center justify-center overflow-hidden bg-grouped"
        style={{
          width,
          height: (width * 9) / 16,
          borderRadius: lengthToken("radius-xl"),
        }}
      >
        {imageUrl ? (
          <Image
            source={{ uri: sizedImageUri(imageUrl, width) }}
            accessibilityIgnoresInvertColors
            contentFit="cover"
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <View
          className="items-center justify-center rounded-full bg-foreground"
          style={{ width: PLAY, height: PLAY }}
        >
          <PlayIcon size={20} color={tokenColor("color-background")} />
        </View>
      </View>
      <Text className="text-[15px] font-semibold text-foreground">
        {trailer.name}
      </Text>
    </Pressable>
  );
}
