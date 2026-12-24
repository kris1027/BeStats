import type { V1LibraryEntry } from "@bestats/core/api/v1/library";
import {
  type LibraryPageKey,
  type LibraryPath,
  libraryPageAt,
  libraryPageName,
  libraryPages,
  libraryPath,
  parseLibraryPathParam,
} from "@bestats/core/catalog/library-list";
import {
  type LibraryType,
  parseLibraryTypeParam,
} from "@bestats/core/catalog/media-type";
import {
  LIBRARY_LIST_FAILED,
  LIBRARY_LIST_FAILED_TITLE,
  LIBRARY_SIGNED_OUT,
  libraryCopy,
  RETRY_ACTION_LABEL,
} from "@bestats/core/tracking/messages";
import { todayUtc } from "@bestats/core/tv/air-status";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { RefreshControl, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  cardActionFor,
  useLibraryCardActions,
} from "@/features/cards/library-actions";
import { MediaSwitchView } from "@/features/catalog/media-switch";
import { useMediaType } from "@/features/catalog/media-type";
import { useLibraryPage } from "@/features/library/library";
import { LibraryCard } from "@/features/library/library-card";
import { LibraryHeader } from "@/features/library/library-header";
import {
  LibraryFooter,
  LibrarySkeleton,
  PreListState,
} from "@/features/library/library-states";
import { useSession } from "@/lib/session";
import { LoadingState, StatePanel } from "@/ui/centered-state";
import { gridCardWidth } from "@/ui/grid-layout";
import { GridList } from "@/ui/grid-list";
import { PinnedBar, usePinnedBar } from "@/ui/pinned-bar";
import { tokenColor } from "@/ui/theme/token-vars";

/**
 * The type and page the params name, or the defaults: Shows, and the type's
 * first page (Up next, Watchlist, Coming soon on games) for a route the type
 * has no page at (prompts/mobile-library-tabs.md at v0.0.105, decision 2). The page
 * always comes from core's `libraryPageAt`, never from a key read off the
 * params (spec 0033, AC-10).
 */
export function resolveLibraryParams(params: {
  type?: string | string[];
  path?: string | string[];
}): { type: LibraryType; path: LibraryPath; page: LibraryPageKey } {
  const type = parseLibraryTypeParam(params.type) ?? "tv";
  const asked = parseLibraryPathParam(params.path);
  const page =
    (asked === null ? null : libraryPageAt(asked, type)) ??
    libraryPages(type)[0];
  return { type, path: libraryPath(page, type), page };
}

/**
 * The Library tab (prompts/mobile-library-tabs.md at v0.0.105, decisions 2, 3 and 7):
 * the Shows, Movies, Games switch, the type's page pills from core, the
 * web's notes, and the page's cards with infinite scroll, read from
 * `/api/v1/me/library`. Placement is the server's (AGENTS.md section 9); the
 * screen only draws it. Signed out it offers Sign in and sends no private
 * request (AGENTS.md section 11).
 */
export function LibraryScreen() {
  const router = useRouter();
  const { session, loading } = useSession();
  const params = useLocalSearchParams<{ type?: string; path?: string }>();
  const { type, path, page } = resolveLibraryParams(params);
  const query = useLibraryPage(type, path, Boolean(session));
  const actions = useLibraryCardActions(type, path, page);
  const { setMediaType } = useMediaType();
  const { width } = useWindowDimensions();
  const cardWidth = gridCardWidth(width);
  const today = todayUtc(new Date());
  // The spinner shows only for a pull the user started. Tied to
  // `isRefetching`, every write's background reload switched it on, and
  // under the large title's translucent bar iOS then left the list pushed
  // down by the spinner's height (prompts/mobile-look-library.md at v0.0.105, build
  // deviations).
  const [pulling, setPulling] = useState(false);
  // The switch floats over the list under the status bar, Library's header
  // hidden; the page pills scroll with the list
  // (prompts/mobile-media-switch-glass.md at v0.0.105, decisions 5 and 12).
  const pinned = usePinnedBar(useSafeAreaInsets().top);

  // Every state keeps the switch, since the hidden header leaves nothing
  // else to name the tab (prompts/mobile-media-switch-glass.md at v0.0.105, manual
  // step 5). The bar comes after the content so it draws over it.
  const bar = (
    <PinnedBar barTop={pinned.barTop} onLayout={pinned.onLayout}>
      <MediaSwitchView
        value={type}
        // The same page on the other tab, Playing to Upcoming, as the web's
        // tabs switch.
        onChange={(next) =>
          router.setParams({ type: next, path: libraryPath(page, next) })
        }
      />
    </PinnedBar>
  );

  if (loading) {
    return (
      <View className="flex-1">
        <PreListState paddingTop={pinned.paddingTop}>
          <LoadingState label="Loading" />
        </PreListState>
        {bar}
      </View>
    );
  }
  if (!session) {
    return (
      <View className="flex-1">
        <PreListState paddingTop={pinned.paddingTop}>
          <StatePanel
            title={LIBRARY_SIGNED_OUT.title}
            description={LIBRARY_SIGNED_OUT.description}
            action={{
              label: "Sign in",
              onPress: () => router.push("/sign-in"),
            }}
          />
        </PreListState>
        {bar}
      </View>
    );
  }

  const name = libraryPageName(page, type);
  // A failed first read and a failed refresh both fail the list: the old
  // cards never stand in for a page that could not be loaded, and an empty
  // page never reads as empty (AGENTS.md section 11, no false success). A
  // failed next page keeps its own footer, since TanStack keeps
  // `isRefetchError` false for it.
  const listFailed = query.isLoadingError || query.isRefetchError;
  const first = listFailed ? undefined : query.data?.pages[0];
  const entries: V1LibraryEntry[] = listFailed
    ? []
    : (query.data?.pages.flatMap((loaded) => loaded.entries) ?? []);
  const nextFailed = query.isFetchNextPageError;
  const copy = libraryCopy(page, type);

  const header = (
    <LibraryHeader
      type={type}
      page={page}
      first={first}
      onSelect={(key) => router.setParams({ path: libraryPath(key, type) })}
      onRetry={() => query.refetch()}
    />
  );

  const empty = query.isPending ? (
    <LibrarySkeleton width={cardWidth} label={`Loading ${name}`} />
  ) : listFailed || !first ? (
    <StatePanel
      tone="error"
      title={LIBRARY_LIST_FAILED_TITLE}
      description={LIBRARY_LIST_FAILED}
      action={{ label: RETRY_ACTION_LABEL, onPress: () => query.refetch() }}
    />
  ) : first.failedCount > 0 ? null : (
    // With titles that failed to load, the header's note and its Retry stand
    // alone: nobody knows yet whether the page is empty (section 11).
    <StatePanel
      title={copy.empty.title}
      description={copy.empty.description}
      action={{
        label: copy.browse,
        onPress: () => {
          setMediaType(type);
          router.navigate("/");
        },
      }}
    />
  );

  return (
    <View className="flex-1">
      <GridList
        accessibilityLabel={name}
        contentInsetAdjustmentBehavior="automatic"
        data={entries}
        keyExtractor={(entry) => `${entry.type}:${entry.id}`}
        paddingTop={pinned.paddingTop}
        header={header}
        empty={empty}
        footer={
          query.isFetchingNextPage || nextFailed ? (
            <LibraryFooter
              loading={query.isFetchingNextPage}
              failed={nextFailed}
              onRetry={() => query.fetchNextPage()}
            />
          ) : undefined
        }
        onEndReached={() => {
          if (query.hasNextPage && !nextFailed && !query.isFetchingNextPage) {
            query.fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.6}
        refreshControl={
          <RefreshControl
            refreshing={pulling}
            onRefresh={() => {
              setPulling(true);
              query.refetch().finally(() => setPulling(false));
            }}
            progressViewOffset={pinned.refreshOffset}
            tintColor={tokenColor("color-foreground")}
          />
        }
        renderCard={(item) => {
          // The web card's quick action for this page, if it has one
          // (prompts/mobile-card-quick-actions.md at v0.0.105, decision 1).
          const action = cardActionFor(item, page);
          return (
            <LibraryCard
              entry={item}
              page={page}
              today={today}
              width={cardWidth}
              quick={
                action
                  ? {
                      action,
                      disabled: actions.isPending(item),
                      onPress: () => actions.run(item, action),
                    }
                  : undefined
              }
            />
          );
        }}
      />
      {bar}
    </View>
  );
}
