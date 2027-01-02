import type { LibraryType } from "@bestats/core/catalog/media-type";
import type { ReactElement, ReactNode } from "react";
import { useState } from "react";
import { RefreshControl } from "react-native";
import { LibraryFooter } from "@/features/library/library-states";
import { updateMessage } from "@/lib/api";
import { whileBusy } from "@/lib/while-busy";
import { GridList } from "@/ui/grid-list";
import { tokenColor } from "@/ui/theme/token-vars";

/** What the grid reads of an infinite library query. */
type PagedQuery = {
  hasNextPage: boolean;
  isError: boolean;
  error: unknown;
  isFetchingNextPage: boolean;
  fetchNextPage: () => Promise<unknown>;
};

/**
 * One library page's cards with infinite scroll, the next page's own footer
 * and pull to refresh, for the Library tab and a profile alike, so the two
 * lists cannot drift apart (spec 0044, AC-5). It decides nothing about what the
 * list holds: the caller passes the entries and the empty state.
 *
 * @param nextFailed The last next page failed, so the footer offers Retry.
 * @param failedMessage The footer's words; Library's own by default, and the
 *   update message in place of either on a 426 (spec 0048, AC-8).
 * @param refreshOffset Where the spinner sits under a pinned bar.
 */
export function LibraryGrid<Entry extends { type: LibraryType; id: number }>({
  label,
  query,
  entries,
  nextFailed,
  failedMessage,
  header,
  empty,
  paddingTop,
  refreshOffset,
  onRefresh,
  renderCard,
}: {
  label: string;
  query: PagedQuery;
  entries: Entry[];
  nextFailed: boolean;
  failedMessage?: string;
  header: ReactNode;
  empty: ReactNode;
  paddingTop?: number;
  refreshOffset?: number;
  onRefresh: () => Promise<unknown>;
  renderCard: (entry: Entry, cardWidth: number) => ReactElement;
}) {
  // The spinner shows only for a pull the user started. Tied to
  // `isRefetching`, every write's background reload switched it on, and
  // under the large title's translucent bar iOS then left the list pushed
  // down by the spinner's height (prompts/mobile-look-library.md at v0.0.105, build
  // deviations).
  const [pulling, setPulling] = useState(false);
  return (
    <GridList
      accessibilityLabel={label}
      contentInsetAdjustmentBehavior="automatic"
      data={entries}
      keyExtractor={(entry) => `${entry.type}:${entry.id}`}
      paddingTop={paddingTop}
      header={header}
      empty={empty}
      footer={
        query.isFetchingNextPage || nextFailed ? (
          <LibraryFooter
            loading={query.isFetchingNextPage}
            failed={nextFailed}
            onRetry={() => void query.fetchNextPage()}
            message={updateMessage(query.error) ?? failedMessage}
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
          onRefresh={() => void whileBusy(setPulling, onRefresh)}
          progressViewOffset={refreshOffset}
          tintColor={tokenColor("color-foreground")}
        />
      }
      renderCard={renderCard}
    />
  );
}
