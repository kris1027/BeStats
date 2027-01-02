import type { V1CatalogItem } from "@bestats/core/api/v1/browse";
import { type CatalogList, listPath } from "@bestats/core/catalog/lists";
import { useQuery } from "@tanstack/react-query";
import { type Href, Link } from "expo-router";
import { Pressable, useWindowDimensions, View } from "react-native";
import { useCardStates } from "@/features/cards/card-states";
import { cardHref, PosterCard } from "@/features/cards/poster-card";
import { catalogKeys, fetchList } from "@/features/catalog/catalog";
import { updateMessage } from "@/lib/api";
import {
  communityRatingText,
  formatCommunityRating,
} from "@/lib/community-rating";
import { HorizontalRow } from "@/ui/horizontal-row";
import { PlatformButton } from "@/ui/native/platform-button";
import { ScoreRing } from "@/ui/score-ring";
import { PosterRowSkeleton } from "@/ui/skeleton";
import { Text } from "@/ui/text";
import { isAccessibilityTextSize } from "@/ui/theme/font-scale";
import { cardDateLabel } from "./dated-card";

/** Card widths in points: Trending is the large row, as on the web. */
const LARGE_CARD = 150;
const CARD = 112;

type Props = {
  list: CatalogList;
  /** How many titles of page 1 to show, from core's `LANDING_COUNTS`. */
  count: number;
  variant: "large" | "row" | "ranked";
  /** The small label above the heading (the sidebar's "In cinemas"). */
  label?: string;
  /** The line under the heading, given the number of titles shown. */
  blurb?: (shown: number) => string | null;
};

/**
 * One section of a catalog landing (prompts/mobile-app-shell-catalog.md at v0.0.105,
 * decision 4): its list's page 1 from `/api/v1/lists`, cut to the web's
 * count. Each section reads on its own query, so a failed list shows
 * "Couldn't load …" with Try again in that section only and the rest of the
 * landing stays, as the web's row states do.
 */
export function LandingSection({ list, count, variant, label, blurb }: Props) {
  const query = useQuery({
    queryKey: [...catalogKeys.list(list.mediaType, list.slug), 1],
    queryFn: () => fetchList(list.mediaType, list.slug, 1),
  });
  const items = query.data?.results.slice(0, count) ?? [];
  // The ranked list draws rows, not cards, so it reads no card state.
  const known = useCardStates(
    list.mediaType,
    variant === "ranked" ? [] : items.map((item) => item.id),
  );
  const line = query.isSuccess && blurb ? blurb(items.length) : null;
  // At the accessibility text sizes See all moves under the title, which
  // then wraps on whole words across the full width (decision 1 of
  // prompts/mobile-large-text-titles.md at v0.0.105).
  const stacked = isAccessibilityTextSize(useWindowDimensions().fontScale);

  return (
    <View className="gap-3 pt-6">
      <View className={stacked ? "items-start gap-1 px-4" : "gap-0.5 px-4"}>
        {label ? (
          <Text className="text-xs font-semibold tracking-wide text-text-label uppercase">
            {label}
          </Text>
        ) : null}
        {/* The title and See all share a baseline, as the web's row does;
            bottom aligned, the 44pt link box lifted its text above the
            title's. The blurb stays under the title in its own column, and
            Yoga takes a column's baseline from its first child, the title.
            At the accessibility sizes this row stacks instead. */}
        <View
          className={
            stacked
              ? "items-start gap-1"
              : "flex-row items-baseline justify-between gap-3"
          }
        >
          <View className={stacked ? "gap-0.5" : "flex-1 gap-0.5"}>
            <Text
              accessibilityRole="header"
              className="text-xl font-bold text-foreground"
            >
              {list.rowTitle}
            </Text>
            {line ? (
              <Text className="text-sm text-text-secondary">{line}</Text>
            ) : null}
          </View>
          <Link href={listPath(list) as Href} asChild>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`See all: ${list.heading}`}
              hitSlop={8}
              className="min-h-11 justify-center px-1"
            >
              <Text className="font-semibold text-text-link">See all</Text>
            </Pressable>
          </Link>
        </View>
      </View>

      {query.isPending ? (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={`Loading ${list.rowTitle}`}
        >
          <PosterRowSkeleton width={variant === "large" ? LARGE_CARD : CARD} />
        </View>
      ) : query.isError ? (
        <View accessibilityRole="alert" className="items-start gap-3 px-4">
          <Text className="text-text-secondary">
            {updateMessage(query.error) ?? `Couldn't load ${list.rowTitle}`}
          </Text>
          <PlatformButton label="Try again" onPress={() => query.refetch()} />
        </View>
      ) : items.length === 0 ? (
        <Text className="px-4 text-sm text-muted-foreground">
          Nothing here right now.
        </Text>
      ) : variant === "ranked" ? (
        <RankedList list={list} items={items} />
      ) : (
        <HorizontalRow
          data={items}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => (
            <PosterCard
              item={item}
              type={list.mediaType}
              width={variant === "large" ? LARGE_CARD : CARD}
              dateLabel={cardDateLabel(list, item)}
              status={known(item.id)}
            />
          )}
        />
      )}
    </View>
  );
}

/**
 * Top rated: the web's numbered list, one row per title, each ending in the
 * community `ScoreRing` on the red to green scale
 * (prompts/score-ring-everywhere.md, prompts/community-rating-scale.md); the row's label still
 * names the source, "TMDB 7.4" (AGENTS.md section 9).
 */
function RankedList({
  list,
  items,
}: {
  list: CatalogList;
  items: V1CatalogItem[];
}) {
  return (
    <View className="px-4">
      {items.map((item, index) => {
        const rating = communityRatingText(
          list.mediaType,
          item.communityRating,
        );
        return (
          <Link key={item.id} href={cardHref(list.mediaType, item.id)} asChild>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={[
                `${index + 1}. ${item.title}`,
                item.year,
                rating,
              ]
                .filter(Boolean)
                .join(", ")}
              className="min-h-11 flex-row items-center gap-4 border-b border-border py-3"
            >
              <Text className="w-8 text-right text-2xl font-bold text-text-label">
                {index + 1}
              </Text>
              <View className="flex-1">
                <Text
                  numberOfLines={1}
                  className="text-base font-semibold text-foreground"
                >
                  {item.title}
                </Text>
                {item.year !== null ? (
                  <Text className="text-sm text-text-secondary">
                    {item.year}
                  </Text>
                ) : null}
              </View>
              {item.communityRating === null ? null : (
                <ScoreRing
                  value={item.communityRating}
                  tone="community"
                  text={formatCommunityRating(item.communityRating)}
                  size="inline"
                />
              )}
            </Pressable>
          </Link>
        );
      })}
    </View>
  );
}
