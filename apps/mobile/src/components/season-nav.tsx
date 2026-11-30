import { Stack, useRouter } from "expo-router";
import { Platform, View } from "react-native";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";

import { tokenColor } from "@/theme/token-vars";

import { PlatformButton } from "./native/platform-button";

type SeasonLink = { seasonNumber: number; name: string };

/**
 * Previous and Next season, as the web's season nav (spec 0009, AC-12). It
 * replaces the screen rather than pushing, so Back still returns to the show
 * instead of walking through every season visited.
 *
 * On iOS they are the screen's bottom toolbar, on Liquid Glass from iOS 26,
 * one at each edge; a toolbar item shows a title or an image, never both, so
 * the chevron is part of the title and the spoken name says which way it
 * goes. Android keeps the buttons at the end of the list
 * (prompts/mobile-native-controls-part-3.md, decisions 21 and 22).
 */
export function SeasonNav({
  showId,
  previous,
  next,
}: {
  showId: number;
  previous: SeasonLink | null;
  next: SeasonLink | null;
}) {
  const router = useRouter();
  if (!previous && !next) return null;
  const go = (seasonNumber: number) =>
    router.replace({
      pathname: "/shows/[id]/season/[number]",
      params: { id: String(showId), number: String(seasonNumber) },
    });
  if (Platform.OS === "ios") {
    return (
      <Stack.Toolbar placement="bottom">
        {previous ? (
          <Stack.Toolbar.Button
            accessibilityLabel={`Previous season, ${previous.name}`}
            onPress={() => go(previous.seasonNumber)}
          >
            <Stack.Toolbar.Label>{`‹ ${previous.name}`}</Stack.Toolbar.Label>
          </Stack.Toolbar.Button>
        ) : null}
        <Stack.Toolbar.Spacer />
        {next ? (
          <Stack.Toolbar.Button
            accessibilityLabel={`Next season, ${next.name}`}
            onPress={() => go(next.seasonNumber)}
          >
            <Stack.Toolbar.Label>{`${next.name} ›`}</Stack.Toolbar.Label>
          </Stack.Toolbar.Button>
        ) : null}
      </Stack.Toolbar>
    );
  }
  return (
    <View className="flex-row flex-wrap justify-between gap-2">
      {previous ? (
        <PlatformButton
          label={previous.name}
          icon={
            <ChevronLeftIcon size={18} color={tokenColor("color-foreground")} />
          }
          accessibilityLabel={`Previous season, ${previous.name}`}
          onPress={() => go(previous.seasonNumber)}
        />
      ) : (
        <View />
      )}
      {next ? (
        <PlatformButton
          label={next.name}
          icon={
            <ChevronRightIcon
              size={18}
              color={tokenColor("color-foreground")}
            />
          }
          iconAfter
          accessibilityLabel={`Next season, ${next.name}`}
          onPress={() => go(next.seasonNumber)}
        />
      ) : null}
    </View>
  );
}
