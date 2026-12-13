import { youtubeWatchUrl } from "@bestats/core/catalog/trailer";
import { Image } from "expo-image";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { sizedImageUri } from "@/lib/images";
import { HorizontalRow } from "@/ui/horizontal-row";
import { PlayIcon } from "@/ui/icons";
import { useOpenLink } from "@/ui/open-link";
import { Text } from "@/ui/text";
import { lengthToken, tokenColor } from "@/ui/theme/token-vars";

type Trailer = { key: string; name: string };

const PLAY = 52;
const SIDE = 16;
/** How much of the next card shows, so a row reads as one that scrolls. */
const PEEK = 48;

/**
 * The trailers a page can open (prompts/more-trailers.md, decision 1): the
 * answer's `trailers`, or with none (an older server) its one `trailer`,
 * keeping only keys `youtubeWatchUrl` accepts, so a key the server should
 * have refused never becomes a link (AGENTS.md section 11, validate what
 * the app opens).
 */
export function titleTrailers(
  source:
    | { trailer: Trailer | null; trailers?: readonly Trailer[] }
    | null
    | undefined,
): Trailer[] {
  if (!source) return [];
  const list =
    source.trailers && source.trailers.length > 0
      ? source.trailers
      : source.trailer
        ? [source.trailer]
        : [];
  return list.filter((trailer) => youtubeWatchUrl(trailer.key) !== null);
}

/**
 * The section's tab and heading: one trailer, or several (decision 5). One
 * word for both, so the tab names the heading it scrolls to and a screen
 * reader's rotor hears the same name (AGENTS.md section 3).
 */
export function trailerHeading(count: number): string {
  return count > 1 ? "Trailers" : "Trailer";
}

/**
 * The title's trailers as 16:9 cards (prompts/media-detail-redesign.md,
 * decision 10; prompts/more-trailers.md, decisions 4 to 6): one full width
 * card, or a row whose next card peeks in. Each shows the title's own
 * artwork with a play glyph and the trailer's name, and opens YouTube
 * through `useOpenLink`, never an embed; no YouTube thumbnail loads, since
 * nothing reaches YouTube before a press (AGENTS.md section 11, no
 * needless personal data leaves the phone). With none, nothing.
 */
export function Trailers({
  trailers,
  title,
  imageUrl,
}: {
  trailers: readonly Trailer[];
  title: string;
  imageUrl: string | null;
}) {
  const screen = useWindowDimensions().width;
  if (trailers.length === 0) return null;
  const [only] = trailers;
  if (trailers.length === 1 && only) {
    return (
      <View className="px-4">
        <TrailerCard
          trailer={only}
          label={`Play the ${title} trailer on YouTube`}
          width={screen - SIDE * 2}
          imageUrl={imageUrl}
        />
      </View>
    );
  }
  return (
    <HorizontalRow
      data={trailers}
      keyExtractor={(trailer) => trailer.key}
      renderItem={({ item }) => (
        <TrailerCard
          trailer={item}
          label={`Play ${item.name}, ${title}, on YouTube`}
          width={screen - SIDE * 2 - PEEK}
          imageUrl={imageUrl}
        />
      )}
    />
  );
}

function TrailerCard({
  trailer,
  label,
  width,
  imageUrl,
}: {
  trailer: Trailer;
  label: string;
  width: number;
  imageUrl: string | null;
}) {
  const openLink = useOpenLink();
  const url = youtubeWatchUrl(trailer.key);
  if (url === null) return null;

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={() => openLink(url)}
      className="gap-2"
      style={{ width }}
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
      <Text
        numberOfLines={2}
        className="text-[15px] font-semibold text-foreground"
      >
        {trailer.name}
      </Text>
    </Pressable>
  );
}
