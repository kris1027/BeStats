import type { V1ListedPerson } from "@bestats/core/api/v1/people";
import { FOLLOW_COPY, type FollowQuestion } from "@bestats/core/people/follow";
import {
  RETRY_ACTION_LABEL,
  SIGN_IN_ACTION_LABEL,
} from "@bestats/core/tracking/messages";
import { FlashList } from "@shopify/flash-list";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { type ReactNode, useState } from "react";
import { Pressable, RefreshControl, View } from "react-native";
import { LibraryFooter } from "@/features/library/library-states";
import { askFirst } from "@/features/people/ask-first";
import {
  type FollowAction,
  matchProfileToList,
} from "@/features/people/follow-cache";
import {
  useFollowBusy,
  useFollowList,
  useFollowWrite,
} from "@/features/people/follows";
import type { FollowList } from "@/features/people/people";
import { useSession } from "@/lib/session";
import { whileBusy } from "@/lib/while-busy";
import { LoadingState, StatePanel } from "@/ui/centered-state";
import { GRID } from "@/ui/grid-layout";
import { GroupedSurface } from "@/ui/grouped-surface";
import { PlatformButton } from "@/ui/native/platform-button";
import { Skeleton } from "@/ui/skeleton";
import { Text } from "@/ui/text";
import { tokenColor } from "@/ui/theme/token-vars";
import { useToast } from "@/ui/toast";

/**
 * One button of a row: what it says, what it does, what it asks first, and what
 * is said aloud once it is done.
 */
export type RowAction = {
  action: FollowAction;
  label: string;
  spoken: (name: string) => string;
  said: (name: string) => string;
  question?: (name: string) => FollowQuestion;
};

/**
 * One of the caller's follow lists (spec 0046, AC-9 to AC-13): names newest
 * first, each opening its profile, with its own visible buttons. A row leaves
 * only once the server confirmed the action. A first load paused offline is a
 * failure with Retry, never a skeleton with no end; a failed next page or
 * reload keeps the people already shown (AC-17), with Retry under them. A pull
 * that failed says so in a toast too, since that Retry may be far below.
 *
 * @param header Scrolls above the list, such as the Following switch.
 */
export function PeopleList({
  list,
  label,
  empty,
  actions,
  header,
}: {
  list: FollowList;
  label: string;
  empty: string;
  actions: readonly RowAction[];
  header?: ReactNode;
}) {
  const client = useQueryClient();
  const router = useRouter();
  const { session, loading } = useSession();
  const query = useFollowList(list, Boolean(session));
  const write = useFollowWrite();
  const toast = useToast();
  const [pulling, setPulling] = useState(false);

  const waiting = loading || (query.isPending && !query.isPaused);
  const people = session
    ? joinPages(query.data?.pages.map((p) => p.people))
    : [];
  const failed =
    !waiting &&
    people.length === 0 &&
    (query.isPending || query.isLoadingError || query.isRefetchError);
  const loadingMore =
    query.isFetchingNextPage || (query.isRefetchError && query.isFetching);

  async function pull() {
    const { isError } = await query.refetch();
    if (isError && people.length > 0) {
      toast.show({
        id: `people-${list}`,
        message: FOLLOW_COPY.listFailed,
        tone: "error",
      });
    }
  }

  function open(person: V1ListedPerson) {
    matchProfileToList(client, list, person);
    router.push({
      pathname: "/users/[username]",
      params: { username: person.username },
    });
  }

  const state =
    !session && !loading ? (
      <StatePanel
        tone="signed-out"
        title={FOLLOW_COPY.signedOutTitle}
        description={FOLLOW_COPY.signedOutDescription}
        action={{
          label: SIGN_IN_ACTION_LABEL,
          onPress: () => router.push("/sign-in"),
        }}
      />
    ) : waiting ? (
      <PeopleLoading />
    ) : failed ? (
      <StatePanel
        tone="error"
        title={FOLLOW_COPY.listFailedTitle}
        description={FOLLOW_COPY.listFailed}
        action={{
          label: RETRY_ACTION_LABEL,
          onPress: () => void query.refetch(),
        }}
      />
    ) : (
      <StatePanel title={empty} />
    );

  return (
    <FlashList
      accessibilityLabel={label}
      contentInsetAdjustmentBehavior="automatic"
      style={{ flex: 1 }}
      contentContainerStyle={{
        paddingTop: GRID.gap,
        paddingBottom: GRID.endPadding,
      }}
      data={people}
      keyExtractor={(person) => person.userId}
      ListHeaderComponent={
        header && session ? (
          <View className="px-4 pb-3">{header}</View>
        ) : undefined
      }
      ListEmptyComponent={state}
      ListFooterComponent={
        people.length > 0 && (loadingMore || query.isError) ? (
          <LibraryFooter
            loading={loadingMore}
            failed={query.isError}
            onRetry={() =>
              void (query.isRefetchError
                ? query.refetch()
                : query.fetchNextPage())
            }
            message={FOLLOW_COPY.listFailed}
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
        session ? (
          <RefreshControl
            refreshing={pulling}
            onRefresh={() => void whileBusy(setPulling, pull)}
            tintColor={tokenColor("color-foreground")}
          />
        ) : undefined
      }
      renderItem={({ item }) => (
        <PersonRow
          person={item}
          actions={actions}
          onOpen={() => open(item)}
          onAction={({ action, question, said }) => {
            const run = () =>
              write({ action, person: item, said: said(item.username) });
            if (question) askFirst(question(item.username), run);
            else run();
          }}
        />
      )}
    />
  );
}

/**
 * The pages as one list. New follows push people down between two reads, so
 * someone can come back on the next page; the first place wins.
 */
function joinPages(pages: V1ListedPerson[][] = []): V1ListedPerson[] {
  const seen = new Map<string, V1ListedPerson>();
  for (const person of pages.flat()) {
    if (!seen.has(person.userId)) seen.set(person.userId, person);
  }
  return [...seen.values()];
}

/**
 * One person: the name opens their profile and the buttons sit beside it, or
 * wrap under it when the two do not fit, as with a long name or large text. It
 * holds no state of its own, since the list recycles its rows.
 */
function PersonRow({
  person,
  actions,
  onOpen,
  onAction,
}: {
  person: V1ListedPerson;
  actions: readonly RowAction[];
  onOpen: () => void;
  onAction: (action: RowAction) => void;
}) {
  const busy = useFollowBusy(person.userId);
  return (
    <View className="px-4 pb-3">
      <GroupedSurface>
        <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={person.username}
            onPress={onOpen}
            style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
            // In points, since a native rem is 14 and `min-h-11` gives 38.5.
            className="min-h-[44px] max-w-full grow justify-center"
          >
            <Text className="text-base font-semibold text-foreground">
              {person.username}
            </Text>
          </Pressable>
          <View className="flex-row flex-wrap gap-2">
            {actions.map((action) => (
              <PlatformButton
                key={action.action}
                label={action.label}
                accessibilityLabel={action.spoken(person.username)}
                disabled={busy}
                onPress={() => onAction(action)}
              />
            ))}
          </View>
        </View>
      </GroupedSurface>
    </View>
  );
}

/** Rows on their way, announced once. */
function PeopleLoading() {
  return (
    <LoadingState label={FOLLOW_COPY.loading}>
      <View className="gap-3 px-4">
        {[0, 1, 2, 3].map((row) => (
          <Skeleton key={row} shape="line" style={{ height: 60 }} />
        ))}
      </View>
    </LoadingState>
  );
}
