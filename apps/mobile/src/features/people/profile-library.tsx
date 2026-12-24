import type { V1PersonProfile } from "@bestats/core/api/v1/people";
import {
  type LibraryPageKey,
  type LibraryPath,
  libraryPageAt,
  libraryPageName,
  libraryPages,
  libraryPath,
} from "@bestats/core/catalog/library-list";
import type { LibraryType } from "@bestats/core/catalog/media-type";
import { PROFILE_PAGE_COPY } from "@bestats/core/people/profile-page";
import { RETRY_ACTION_LABEL } from "@bestats/core/tracking/messages";
import { type ReactNode, useEffect, useEffectEvent, useState } from "react";
import { RefreshControl, useWindowDimensions, View } from "react-native";
import { MediaSwitchView } from "@/features/catalog/media-switch";
import { LibraryHeader } from "@/features/library/library-header";
import {
  LibraryFooter,
  LibrarySkeleton,
} from "@/features/library/library-states";
import { isNotFound, usePersonLibrary } from "@/features/people/people";
import { ProfileLibraryCard } from "@/features/people/profile-library-card";
import { StatePanel } from "@/ui/centered-state";
import { gridCardWidth } from "@/ui/grid-layout";
import { GridList } from "@/ui/grid-list";
import { tokenColor } from "@/ui/theme/token-vars";

/** The library page a profile is open on, kept by the screen. */
export type ProfileLibraryPlace = { type: LibraryType; path: LibraryPath };

/** Shows, Up next: where every profile opens, as the Library tab does. */
export const FIRST_LIBRARY_PLACE: ProfileLibraryPlace = {
  type: "tv",
  path: libraryPath(libraryPages("tv")[0], "tv"),
};

/** The people whose library this viewer may see (spec 0044, AC-5). */
export type OpenProfile = Extract<V1PersonProfile, { access: "self" | "full" }>;

/**
 * The whole full view as one scrolling list (spec 0044, AC-5 to AC-8, AC-12):
 * `header`, the Shows, Movies, Games switch, the type's pages, and the cards.
 * The two controls scroll with it, unlike Library's pinned switch, since this
 * screen already has a bar with Back.
 *
 * A not found means access was lost (AC-13): the cards go and `onAccessLost`
 * decides, so a lost library never looks like an empty one.
 *
 * @param rechecked The profile was just looked up again and still says the
 *   library is open, so a not found now shows an error instead of a wait.
 * @param onRefresh Looks the profile up again; false when the library is no
 *   longer this viewer's to read.
 */
export function ProfileLibrary({
  profile,
  header,
  place,
  onPlace,
  rechecked,
  onAccessLost,
  onRecheck,
  onRefresh,
}: {
  profile: OpenProfile;
  header: ReactNode;
  place: ProfileLibraryPlace;
  onPlace: (next: ProfileLibraryPlace) => void;
  rechecked: boolean;
  onAccessLost: () => void;
  onRecheck: () => void;
  onRefresh: () => Promise<boolean>;
}) {
  const { type, path } = place;
  const page: LibraryPageKey = libraryPageAt(path, type) ?? "watchlist";
  const query = usePersonLibrary(profile.userId, type, path);
  const { width } = useWindowDimensions();
  const [pulling, setPulling] = useState(false);

  const lost = isNotFound(query.error);
  const reportLost = useEffectEvent(onAccessLost);
  useEffect(() => {
    if (lost) reportLost();
  }, [lost]);

  // As in Library: a failed first load or refresh fails the list, and a failed
  // next page keeps what loaded with its own footer. Lost access always fails
  // it, wherever it was noticed. A first load paused offline fails too, or its
  // skeleton would never end (AC-12).
  const paused = query.isPending && query.isPaused;
  const failed = lost || paused || query.isLoadingError || query.isRefetchError;
  const loaded = failed ? [] : (query.data?.pages ?? []);
  const nextFailed = query.isFetchNextPageError && !lost;
  const waiting = (query.isPending && !paused) || (lost && !rechecked);
  const retry = lost ? onRecheck : () => void query.refetch();

  const empty = waiting ? (
    <LibrarySkeleton
      width={gridCardWidth(width)}
      label={`Loading ${libraryPageName(page, type)}`}
    />
  ) : failed ? (
    <StatePanel
      tone="error"
      title={PROFILE_PAGE_COPY.listFailedTitle}
      description={PROFILE_PAGE_COPY.listFailed}
      action={{ label: RETRY_ACTION_LABEL, onPress: retry }}
    />
  ) : loaded[0]?.failedCount ? null : (
    // With titles that failed to load, the header's note and its Retry stand
    // alone: nobody knows yet whether the page is empty (AC-12).
    <StatePanel title={PROFILE_PAGE_COPY.empty} />
  );

  async function refresh() {
    setPulling(true);
    if (await onRefresh()) await query.refetch();
    setPulling(false);
  }

  return (
    <GridList
      accessibilityLabel={libraryPageName(page, type)}
      contentInsetAdjustmentBehavior="automatic"
      data={loaded.flatMap((one) => one.entries)}
      keyExtractor={(entry) => `${entry.type}:${entry.id}`}
      header={
        <View className="gap-3">
          {header}
          <View className="px-4">
            <MediaSwitchView
              value={type}
              // The same page on the other type, as the Library tab switches.
              onChange={(next) =>
                onPlace({ type: next, path: libraryPath(page, next) })
              }
            />
          </View>
          <LibraryHeader
            type={type}
            page={page}
            first={loaded[0]}
            onSelect={(key) => onPlace({ type, path: libraryPath(key, type) })}
            onRetry={() => void query.refetch()}
            checked={PROFILE_PAGE_COPY.checked}
          />
        </View>
      }
      empty={empty}
      footer={
        query.isFetchingNextPage || nextFailed ? (
          <LibraryFooter
            loading={query.isFetchingNextPage}
            failed={nextFailed}
            onRetry={() => void query.fetchNextPage()}
            message={PROFILE_PAGE_COPY.listFailed}
          />
        ) : undefined
      }
      onEndReached={() => {
        if (query.hasNextPage && !query.isError && !query.isFetchingNextPage) {
          void query.fetchNextPage();
        }
      }}
      onEndReachedThreshold={0.6}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          onRefresh={() => void refresh()}
          tintColor={tokenColor("color-foreground")}
        />
      }
      renderCard={(entry, cardWidth) => (
        <ProfileLibraryCard
          entry={entry}
          page={page}
          own={profile.access === "self"}
          width={cardWidth}
        />
      )}
    />
  );
}
