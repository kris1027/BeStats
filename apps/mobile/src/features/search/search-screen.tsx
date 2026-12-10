import type { V1Search } from "@bestats/core/api/v1/browse";
import { CATALOG_SOURCES } from "@bestats/core/catalog/media-type";
import {
  FILTER_DEBOUNCE_MS,
  MAX_QUERY_LENGTH,
} from "@bestats/core/search/constants";
import { mediaNoun } from "@bestats/core/search/count";
import {
  emptySearchParams,
  type SearchParams,
} from "@bestats/core/search/params";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { HeaderHeightContext } from "expo-router/react-navigation";
import { type ReactNode, use, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, Pressable, View } from "react-native";
import type { SearchBarCommands } from "react-native-screens";
import { PosterGrid } from "@/features/cards/poster-grid";
import { catalogKeys, fetchSearch } from "@/features/catalog/catalog";
import { MediaSwitch } from "@/features/catalog/media-switch";
import { useMediaType } from "@/features/catalog/media-type";
import { joinPageResults } from "@/features/catalog/page-results";
import { FiltersSheet } from "@/features/search/filters-sheet";
import { searchView } from "@/features/search/search-results";
import { ApiError } from "@/lib/api";
import { LoadingState, StatePanel } from "@/ui/centered-state";
import { MATERIAL_ICONS } from "@/ui/icons";
import { NATIVE_COPY } from "@/ui/native/native-copy";
import { PlatformButton } from "@/ui/native/platform-button";
import { PinnedBar, usePinnedBar } from "@/ui/pinned-bar";
import { Text } from "@/ui/text";

/** True for the 404 a page past the last one answers: the results' end. */
function isPastEnd(error: unknown): boolean {
  return error instanceof ApiError && error.code === "not_found";
}

/**
 * Search (prompts/mobile-app-shell-catalog.md at v0.0.105, decision 7): the web's
 * `/search` with the same params, sent through core's `searchHref`, and the
 * same count copy and states (AGENTS.md section 10). The title field is the
 * platform's own search bar (`Stack.SearchBar`), which on iOS 26 and later
 * joins the Search tab at the bottom, and Filters sits in the native header
 * toolbar; the media switch stays pinned under the header
 * (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 10). Titles load as you
 * scroll; a filtered title search loads its next TMDB range on Load more,
 * since each range may keep none. The query and filters live in this
 * screen, which the tab's stack keeps mounted, so they survive opening a
 * title and coming back.
 */
export function SearchScreen() {
  const { mediaType } = useMediaType();
  const [text, setText] = useState("");
  const [params, setParams] = useState<SearchParams>(() =>
    emptySearchParams(mediaType),
  );
  const [filtersOpen, setFiltersOpen] = useState(false);
  const currentYear = new Date().getUTCFullYear();
  // The switch floats under the native header (part 2, decision 10).
  const pinned = usePinnedBar(use(HeaderHeightContext) ?? 0);
  const searchBar = useRef<SearchBarCommands>(null);

  // A new catalog keeps the title and drops filters, whose genre ids belong
  // to the old catalog. Adjusted during render, not in an effect: an effect
  // commits one frame of the old type's grid, placeholder and caption first,
  // and its cards stay tappable until the second pass lands.
  if (params.type !== mediaType) {
    setParams({ ...emptySearchParams(mediaType), q: params.q });
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      const q = text.trim() === "" ? null : text.trim();
      setParams((current) => (current.q === q ? current : { ...current, q }));
    }, FILTER_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const placeholder = `Search ${mediaNoun(params.type)} by title`;

  /**
   * The native bar has no length limit, so text past `MAX_QUERY_LENGTH` is
   * cut in the bar and the query (AGENTS.md section 11, validate input).
   */
  function onSearchText(next: string) {
    const capped = next.slice(0, MAX_QUERY_LENGTH);
    if (capped !== next) searchBar.current?.setText(capped);
    setText(capped);
  }

  function clearAll() {
    searchBar.current?.clearText();
    setText("");
    setParams(emptySearchParams(params.type));
  }

  const query = useInfiniteQuery({
    queryKey: catalogKeys.search(params),
    queryFn: ({ pageParam }) => fetchSearch(params, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last: V1Search) => last.nextPage ?? undefined,
  });

  const filterCount =
    params.genreIds.length +
    params.platformIds.length +
    (params.year === null ? 0 : 1) +
    (params.rating === null ? 0 : 1);

  const filtersLabel =
    filterCount > 0
      ? `${NATIVE_COPY.filters} (${filterCount})`
      : NATIVE_COPY.filters;

  const header =
    filterCount > 0 || params.q !== null ? (
      <View className="flex-row px-4 pb-3">
        <Pressable
          accessibilityRole="button"
          onPress={clearAll}
          className="min-h-11 justify-center px-2"
        >
          <Text className="text-text-link">Clear filters</Text>
        </Pressable>
      </View>
    ) : null;

  const sheet = (
    <FiltersSheet
      visible={filtersOpen}
      params={params}
      currentYear={currentYear}
      onClose={() => setFiltersOpen(false)}
      onChange={(next) => setParams((current) => ({ ...current, ...next }))}
    />
  );

  const source = CATALOG_SOURCES[params.type];

  // One tree for every state, so the grid keeps its scroll position while a
  // new search loads.
  let status: ReactNode = null;
  if (query.isPending) {
    status = <LoadingState layout="grid" label="Loading results" />;
  } else if (query.isLoadingError) {
    const invalid =
      query.error instanceof ApiError && query.error.code === "invalid_input";
    status = invalid ? (
      <StatePanel
        title="That filter isn't valid"
        description="One of these filters isn't one we can search with."
        action={{
          label: "Clear filters",
          // Keeps the title the header bar still shows.
          onPress: () =>
            setParams({ ...emptySearchParams(params.type), q: params.q }),
        }}
      />
    ) : (
      <StatePanel
        tone="error"
        title={`Couldn't reach ${source}`}
        description={`${source} didn't respond. Try again in a moment.`}
        action={{ label: "Try again", onPress: () => query.refetch() }}
      />
    );
  } else if (query.isRefetchError) {
    // Stale results stay on screen, but never as if they were current
    // (AGENTS.md section 11, no false success).
    status = (
      <StatePanel
        tone="error"
        title={`Couldn't refresh from ${source}`}
        description="These results may be out of date."
        action={{ label: "Try again", onPress: () => query.refetch() }}
      />
    );
  }

  const pages = query.data?.pages ?? [];
  const ended =
    !query.hasNextPage ||
    (query.isFetchNextPageError && isPastEnd(query.error));
  const nextFailed = query.isFetchNextPageError && !isPastEnd(query.error);
  const view = pages.length > 0 ? searchView(params, pages, !ended) : null;
  const filteredSearch = pages[0]?.mode === "filtered_search";
  const items = joinPageResults(pages);

  const more = query.isFetchingNextPage ? (
    <ActivityIndicator className="py-6" accessibilityLabel="Loading more" />
  ) : nextFailed ? (
    <View accessibilityRole="alert" className="items-center gap-3 py-6">
      <Text className="text-text-secondary">
        {source} didn't respond. Try again in a moment.
      </Text>
      <PlatformButton label="Try again" onPress={() => query.fetchNextPage()} />
    </View>
  ) : filteredSearch && !ended ? (
    <View className="items-center py-6">
      <PlatformButton label="Load more" onPress={() => query.fetchNextPage()} />
    </View>
  ) : null;

  return (
    <View className="flex-1">
      <PosterGrid
        paddingTop={pinned.paddingTop}
        accessibilityLabel="Search results"
        items={view?.kind === "results" ? items : []}
        type={params.type}
        onEndReached={() => {
          if (
            view?.kind === "results" &&
            !filteredSearch &&
            !ended &&
            !nextFailed &&
            !query.isFetchingNextPage
          ) {
            query.fetchNextPage();
          }
        }}
        header={
          <View>
            {header}
            {view?.kind === "results" && view.countLine ? (
              <Text className="px-4 pb-3 text-sm text-muted-foreground">
                {view.countLine}
              </Text>
            ) : null}
          </View>
        }
        footer={
          <View>
            {status}
            {view?.kind === "no_matches" || view?.kind === "scan_empty" ? (
              <StatePanel title={view.title} description={view.description} />
            ) : null}
            {view === null || view.kind === "no_matches" ? null : more}
          </View>
        }
      />
      <Stack.SearchBar
        ref={searchBar}
        placeholder={placeholder}
        hideWhenScrolling={false}
        // Filters lives in the bar, so the bar stays while searching.
        hideNavigationBar={false}
        obscureBackground={false}
        autoCapitalize="none"
        onChangeText={(event) => onSearchText(event.nativeEvent.text)}
        onCancelButtonPress={() => onSearchText("")}
      />
      <Stack.Toolbar placement="right">
        {/* iOS shows words, not an icon, so the count shows: the toolbar's
            own badge and spoken name did not follow a change on iOS 27.
            Android's toolbar draws only an icon button and drops one without
            an image, so there Filters is Material's filter icon with the
            count in a badge, read as "Filters, 2" (spec 0041, AC-5). */}
        <Stack.Toolbar.Button
          accessibilityLabel={
            Platform.OS === "android" ? NATIVE_COPY.filters : filtersLabel
          }
          onPress={() => setFiltersOpen(true)}
        >
          {/* An array, not a fragment: the toolbar finds its icon and badge
              among its direct children, and a fragment hides them. */}
          {Platform.OS === "android" ? (
            [
              <Stack.Toolbar.Icon key="icon" src={MATERIAL_ICONS.filterList} />,
              filterCount > 0 ? (
                <Stack.Toolbar.Badge key="badge">
                  {String(filterCount)}
                </Stack.Toolbar.Badge>
              ) : null,
            ]
          ) : (
            <Stack.Toolbar.Label>{filtersLabel}</Stack.Toolbar.Label>
          )}
        </Stack.Toolbar.Button>
      </Stack.Toolbar>
      <PinnedBar barTop={pinned.barTop} onLayout={pinned.onLayout}>
        <MediaSwitch />
      </PinnedBar>
      {sheet}
    </View>
  );
}
