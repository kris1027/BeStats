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
 * On iOS they are chevrons in the native header, each named for the season
 * it opens: a bottom toolbar sat under iOS 27's floating tab bar and could
 * not be tapped, so the owner moved them up on 2026-11-30. Android keeps the
 * buttons at the end of the list (prompts/mobile-native-controls-part-3.md at v0.0.105,
 * decisions 21 and 22).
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
      <Stack.Toolbar placement="right">
        {previous ? (
          <Stack.Toolbar.Button
            icon="chevron.left"
            accessibilityLabel={`Previous season, ${previous.name}`}
            onPress={() => go(previous.seasonNumber)}
          />
        ) : null}
        {next ? (
          <Stack.Toolbar.Button
            icon="chevron.right"
            accessibilityLabel={`Next season, ${next.name}`}
            onPress={() => go(next.seasonNumber)}
          />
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
