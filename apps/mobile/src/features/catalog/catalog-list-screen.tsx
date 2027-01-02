import type { V1List } from "@bestats/core/api/v1/browse";
import type { CatalogList } from "@bestats/core/catalog/lists";
import { CATALOG_SOURCES } from "@bestats/core/catalog/media-type";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { PosterGrid } from "@/features/cards/poster-grid";
import { catalogKeys, fetchList } from "@/features/catalog/catalog";
import { cardDateLabel } from "@/features/catalog/dated-card";
import { joinPageResults } from "@/features/catalog/page-results";
import { ApiError, updateMessage } from "@/lib/api";
import { LoadingState, StatePanel } from "@/ui/centered-state";
import { PlatformButton } from "@/ui/native/platform-button";
import { Text } from "@/ui/text";

/** True for the 404 a page past the last one answers: the list's end. */
function isPastEnd(error: unknown): boolean {
  return error instanceof ApiError && error.code === "not_found";
}

/**
 * A catalog list's page (`/shows/popular`, `/games/coming-soon`), the web's
 * list page with infinite scroll in place of numbered pages
 * (prompts/mobile-app-shell-catalog.md at v0.0.105, decision 6). A 404 past the end ends
 * the list quietly; any other failure after the first page shows Try again
 * under what already loaded, so nothing loaded is lost.
 */
export function CatalogListScreen({ list }: { list: CatalogList }) {
  const query = useInfiniteQuery({
    queryKey: catalogKeys.list(list.mediaType, list.slug),
    queryFn: ({ pageParam }) => fetchList(list.mediaType, list.slug, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last: V1List) => last.nextPage ?? undefined,
  });
  const source = CATALOG_SOURCES[list.mediaType];
  const update = updateMessage(query.error);

  const title = <Stack.Screen options={{ title: list.heading }} />;

  if (query.isPending) {
    return (
      <>
        {title}
        <LoadingState layout="grid" label={`Loading ${list.heading}`} />
      </>
    );
  }
  // Only a failed first page replaces the screen; a later page's failure
  // keeps what loaded (TanStack also sets `isError` then).
  if (query.isLoadingError || !query.data) {
    return (
      <View className="flex-1">
        {title}
        <StatePanel
          tone="error"
          title={update ?? `Couldn't reach ${source}`}
          description={
            update
              ? undefined
              : `${source} didn't respond. Try again in a moment.`
          }
          action={{ label: "Try again", onPress: () => query.refetch() }}
        />
      </View>
    );
  }

  const items = joinPageResults(query.data.pages);
  const ended =
    !query.hasNextPage ||
    (query.isFetchNextPageError && isPastEnd(query.error));
  const nextFailed = query.isFetchNextPageError && !isPastEnd(query.error);

  return (
    <View className="flex-1">
      {title}
      <PosterGrid
        accessibilityLabel={list.heading}
        items={items}
        type={list.mediaType}
        dateLabel={(item) => cardDateLabel(list, item)}
        onEndReached={() => {
          if (!ended && !nextFailed && !query.isFetchingNextPage) {
            query.fetchNextPage();
          }
        }}
        header={
          <Text className="px-4 pt-2 pb-1 text-text-secondary">
            {list.note}
          </Text>
        }
        footer={
          <View>
            {items.length === 0 ? (
              <StatePanel title="Nothing here right now." />
            ) : query.isFetchingNextPage ? (
              <ActivityIndicator
                className="py-6"
                accessibilityLabel="Loading more"
              />
            ) : nextFailed ? (
              <View
                accessibilityRole="alert"
                className="items-center gap-3 py-6"
              >
                <Text className="text-text-secondary">
                  {update ?? `${source} didn't respond. Try again in a moment.`}
                </Text>
                <PlatformButton
                  label="Try again"
                  onPress={() => query.fetchNextPage()}
                />
              </View>
            ) : null}
          </View>
        }
      />
    </View>
  );
}
