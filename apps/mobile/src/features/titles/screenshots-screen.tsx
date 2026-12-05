import { gameIdParamSchema } from "@bestats/core/api/v1/game";
import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  useWindowDimensions,
  View,
} from "react-native";
import { catalogKeys, fetchGame } from "@/features/catalog/catalog";
import { sizedImageUri } from "@/lib/images";
import { NATIVE_COPY } from "@/ui/native/native-copy";

import { TitleRead } from "./title-states";

/**
 * The page a screenshot link asks for, as a whole number inside the list:
 * anything else (missing, negative, past the end, not a number) opens the
 * first, so a hand made link never opens an empty page (AGENTS.md section
 * 11: validate params).
 */
export function screenshotIndex(param: unknown, count: number): number {
  if (typeof param !== "string" || !/^\d+$/.test(param)) return 0;
  const index = Number(param);
  return index < count ? index : 0;
}

/**
 * A game's screenshots full screen (prompts/mobile-native-controls-part-3.md at v0.0.105,
 * decision 19): a paging list in a full screen modal, with the system's
 * Done in the header and "n of m" as its title, following the page. The
 * URLs are the game read's, already cached by the game screen, so opening
 * it costs no request; a cold link reads the game like the game screen.
 *
 * Governed by apps/mobile/AGENTS.md, Files.
 */
export function ScreenshotsScreen() {
  const params = useLocalSearchParams<{ id: string; index?: string }>();
  const parsed = gameIdParamSchema.safeParse(params.id);
  const id = parsed.success ? parsed.data : 0;
  const game = useQuery({
    queryKey: catalogKeys.game(id),
    queryFn: () => fetchGame(id),
    enabled: parsed.success,
  });
  return (
    <TitleRead
      valid={parsed.success}
      read={game}
      loadingLabel="Loading the screenshots"
    >
      {(detail) => (
        <Pager
          name={detail.name}
          urls={detail.screenshotUrls}
          start={screenshotIndex(params.index, detail.screenshotUrls.length)}
        />
      )}
    </TitleRead>
  );
}

function Pager({
  name,
  urls,
  start,
}: {
  name: string;
  urls: string[];
  start: number;
}) {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const [page, setPage] = useState(start);
  const title = urls.length > 0 ? `${page + 1} of ${urls.length}` : name;

  function settle(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const next = Math.round(event.nativeEvent.contentOffset.x / width);
    if (next >= 0 && next < urls.length) setPage(next);
  }

  return (
    <View className="flex-1 justify-center">
      <Stack.Screen options={{ title }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          accessibilityLabel={NATIVE_COPY.done}
          onPress={() => router.back()}
        >
          <Stack.Toolbar.Label>{NATIVE_COPY.done}</Stack.Toolbar.Label>
        </Stack.Toolbar.Button>
      </Stack.Toolbar>
      <FlatList
        horizontal
        pagingEnabled
        data={urls}
        initialScrollIndex={start}
        getItemLayout={(_, index) => ({
          length: width,
          offset: width * index,
          index,
        })}
        onMomentumScrollEnd={settle}
        keyExtractor={(url) => url}
        showsHorizontalScrollIndicator={false}
        renderItem={({ item, index }) => (
          <Image
            source={{ uri: sizedImageUri(item, width) }}
            accessibilityLabel={`${name} screenshot ${index + 1} of ${urls.length}`}
            contentFit="contain"
            style={{ width, height: height * 0.7 }}
          />
        )}
      />
    </View>
  );
}
