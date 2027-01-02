import type { V1CatalogItem } from "@bestats/core/api/v1/browse";
import type { V1TitleExtras } from "@bestats/core/api/v1/extras";
import {
  CATALOG_SOURCES,
  type LibraryType,
} from "@bestats/core/catalog/media-type";
import {
  ALL_WATCH_OPTIONS_LABEL,
  notStreamingLine,
  WHERE_TO_WATCH_GROUPS,
  whereToWatchHeading,
} from "@bestats/core/catalog/where-to-watch";
import { JUSTWATCH_ATTRIBUTION } from "@bestats/core/legal/operator";
import { View } from "react-native";
import { useCardStates } from "@/features/cards/card-states";
import { PosterCard } from "@/features/cards/poster-card";
import { updateMessage } from "@/lib/api";
import { HorizontalRow } from "@/ui/horizontal-row";
import { NATIVE_COPY } from "@/ui/native/native-copy";
import { PlatformButton } from "@/ui/native/platform-button";
import { useOpenLink } from "@/ui/open-link";
import { PosterRowSkeleton, Skeleton } from "@/ui/skeleton";
import { Text } from "@/ui/text";
import { lengthToken } from "@/ui/theme/token-vars";
import { SectionHeading } from "./section-heading";

/** The web's provider logo size, in points (spec 0022, AC-12). */
const LOGO_SIZE = 48;
/** The Home row card width, so More like this matches a landing row. */
const ROW_CARD = 120;

/**
 * The state of one extras read, as a section needs it: the screens pass
 * their TanStack query straight in, so loading, failure and Try again stay
 * per section and never touch the title (prompts/mobile-look-title-extras.md at v0.0.105,
 * decision 5).
 */
type ReadState<T> = {
  isPending: boolean;
  isError: boolean;
  error: unknown;
  data: T | undefined;
  refetch: () => unknown;
};

/**
 * A failed extras read inside its own section (decision 5): one line naming
 * what and from where, as the web's section error line, or the update message on
 * a 426 (spec 0048, AC-8), and Try again, which refetches only the extras.
 */
function SectionError({
  what,
  source,
  error,
  retry,
}: {
  what: string;
  source: string;
  error: unknown;
  retry: () => unknown;
}) {
  return (
    <View accessibilityRole="alert" className="items-start gap-3 px-4">
      <Text className="text-text-secondary">
        {updateMessage(error) ?? `Couldn't load ${what} from ${source}.`}
      </Text>
      <PlatformButton label="Try again" onPress={() => retry()} />
    </View>
  );
}

/**
 * Where to watch in the connection's country (spec 0022, AC-12; decisions 1
 * and 7): the heading names the country, each group shows only with a
 * provider, "All options on TMDB" opens TMDB's watch page there, and the
 * JustWatch credit TMDB's data asks for always shows once loaded. With no
 * providers it says so and never borrows another country's.
 */
export function WhereToWatch({ read }: { read: ReadState<V1TitleExtras> }) {
  const openLink = useOpenLink();
  if (read.isPending) {
    return (
      <View className="gap-3">
        <SectionHeading>{whereToWatchHeading(null)}</SectionHeading>
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Loading where to watch"
          className="flex-row gap-2.5 px-4"
        >
          {["a", "b", "c", "d"].map((key) => (
            <Skeleton
              key={key}
              shape="line"
              style={{
                width: LOGO_SIZE,
                height: LOGO_SIZE,
                borderRadius: lengthToken("radius-lg"),
              }}
            />
          ))}
        </View>
      </View>
    );
  }
  if (read.isError || read.data === undefined) {
    return (
      <View className="gap-3">
        <SectionHeading>{whereToWatchHeading(null)}</SectionHeading>
        <SectionError
          what="where to watch"
          source={CATALOG_SOURCES.movie}
          error={read.error}
          retry={read.refetch}
        />
      </View>
    );
  }

  const { region, watch } = read.data;
  const groups = WHERE_TO_WATCH_GROUPS.map((group) => ({
    ...group,
    providers: watch?.[group.key] ?? [],
  })).filter((group) => group.providers.length > 0);
  const link = groups.length > 0 ? (watch?.link ?? null) : null;

  return (
    <View className="gap-3">
      <SectionHeading>{whereToWatchHeading(region.name)}</SectionHeading>
      <View className="gap-4 px-4">
        {groups.length === 0 ? (
          <Text className="text-muted-foreground">
            {notStreamingLine(region.name)}
          </Text>
        ) : (
          groups.map((group) => (
            <View key={group.key} className="gap-2">
              <Text className="text-[13px] text-text-secondary">
                {group.label}
              </Text>
              <View className="flex-row flex-wrap gap-1.5">
                {group.providers.map((provider) => (
                  <ProviderChip key={provider.id} name={provider.name} />
                ))}
              </View>
            </View>
          ))
        )}
        <View className="gap-1">
          {link ? (
            <View className="self-start">
              <PlatformButton
                variant="link"
                label={ALL_WATCH_OPTIONS_LABEL}
                accessibilityLabel={`${ALL_WATCH_OPTIONS_LABEL}, ${NATIVE_COPY.opensInBrowser}`}
                onPress={() => openLink(link)}
              />
            </View>
          ) : null}
          <Text className="text-sm text-muted-foreground">
            {JUSTWATCH_ATTRIBUTION}
          </Text>
        </View>
      </View>
    </View>
  );
}

/**
 * A provider as a text chip (prompts/media-detail-redesign.md, decision 11):
 * the name TMDB gives, on a flat grouped tile, so a missing logo never
 * changes the row's look.
 */
function ProviderChip({ name }: { name: string }) {
  return (
    <View className="h-[34px] justify-center rounded-[10px] bg-grouped px-3">
      <Text className="text-sm font-medium text-foreground">{name}</Text>
    </View>
  );
}

/**
 * A game's Where to play (decision 11): its platforms as the same chips,
 * since IGDB names platforms and no stores. Nothing when it lists none.
 */
export function WhereToPlay({
  platforms,
}: {
  platforms: readonly { name: string }[];
}) {
  if (platforms.length === 0) return null;
  return (
    <View className="gap-3">
      <SectionHeading>Where to play</SectionHeading>
      <View
        accessible
        accessibilityLabel={`Platforms: ${platforms.map((p) => p.name).join(", ")}`}
        className="flex-row flex-wrap gap-1.5 px-4"
      >
        {platforms.map((platform) => (
          <ProviderChip key={platform.name} name={platform.name} />
        ))}
      </View>
    </View>
  );
}

/**
 * More like this (spec 0022, AC-14; spec 0031, AC-8 for a game; decision 6):
 * up to 12 recommendations or similar games as Home row cards, with no See
 * all. Its own skeleton while loading and its own error line; with none,
 * the section is left out. Signed in, its cards carry the user's marks and
 * long press actions, as Home's do (prompts/mobile-look-card-actions.md at v0.0.105).
 */
export function MoreLikeThis({
  type,
  read,
}: {
  type: LibraryType;
  read: ReadState<readonly V1CatalogItem[]>;
}) {
  const known = useCardStates(type, read.data?.map((item) => item.id) ?? []);
  if (!read.isPending && !read.isError && (read.data?.length ?? 0) === 0) {
    return null;
  }
  return (
    <View className="gap-3">
      <SectionHeading>More like this</SectionHeading>
      {read.isPending ? (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Loading more like this"
        >
          <PosterRowSkeleton width={ROW_CARD} />
        </View>
      ) : read.isError || read.data === undefined ? (
        <SectionError
          what={type === "game" ? "similar games" : "recommendations"}
          source={CATALOG_SOURCES[type]}
          error={read.error}
          retry={read.refetch}
        />
      ) : (
        <HorizontalRow
          data={read.data}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => (
            <PosterCard
              item={item}
              type={type}
              width={ROW_CARD}
              status={known(item.id)}
            />
          )}
        />
      )}
    </View>
  );
}

/**
 * More like this fed by a movie's or show's extras read, in its slot of the
 * screen's order (decision 6), with the padding the sections around it use.
 * Left out entirely once the read shows no recommendations.
 */
export function MoreLikeThisSlot({
  type,
  read,
}: {
  type: "movie" | "tv";
  read: ReadState<V1TitleExtras>;
}) {
  if (read.data !== undefined && read.data.recommendations.length === 0) {
    return null;
  }
  return (
    <View>
      <MoreLikeThis
        type={type}
        read={{
          isPending: read.isPending,
          isError: read.isError,
          error: read.error,
          data: read.data?.recommendations,
          refetch: read.refetch,
        }}
      />
    </View>
  );
}

/** The hero's age pill from the extras read: absent until it loads, then
 * only when the connection's country has a rating (decision 8). */
export function ageRatingOf(
  extras: V1TitleExtras | undefined,
): { rating: string; regionName: string } | null {
  if (!extras?.ageRating) return null;
  return { rating: extras.ageRating, regionName: extras.region.name };
}
