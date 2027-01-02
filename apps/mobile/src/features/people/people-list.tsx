import type { V1ListedPerson } from "@bestats/core/api/v1/people";
import { BLOCK_COPY, FOLLOW_COPY } from "@bestats/core/people/follow";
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
import {
  type PersonAction,
  runPersonAction,
} from "@/features/people/follow-actions";
import { matchProfileToList } from "@/features/people/follow-cache";
import {
  type FollowWrite,
  personToastId,
  useFollowBusy,
  useFollowList,
  useFollowWrite,
} from "@/features/people/follows";
import { PersonMenu } from "@/features/people/native/person-menu";
import type { PeopleListName } from "@/features/people/people";
import { usePersonMenuItems } from "@/features/people/person-menu-items";
import { updateMessage } from "@/lib/api";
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
 * One of the caller's lists of people (spec 0046, AC-9 to AC-13; spec 0047,
 * AC-2, AC-11): names newest
 * first, each opening its profile, with its own visible buttons. A row leaves
 * only once the server confirmed the action. A first load paused offline is a
 * failure with Retry, never a skeleton with no end; a failed next page or
 * reload keeps the people already shown (AC-17), with Retry under them. A pull
 * that failed says so in a toast too, since that Retry may be far below.
 *
 * @param menu Gives each row the "..." button with Report and Block, on the
 *   lists where other people reach the caller.
 * @param header Scrolls above the list, such as the Following switch.
 */
export function PeopleList({
  list,
  label,
  empty,
  actions,
  menu,
  header,
}: {
  list: PeopleListName;
  label: string;
  empty: string;
  actions: readonly PersonAction[];
  menu?: boolean;
  header?: ReactNode;
}) {
  const client = useQueryClient();
  const router = useRouter();
  const { session, loading } = useSession();
  const query = useFollowList(list, Boolean(session));
  const toast = useToast();
  const write = useFollowWrite({
    // A list has no page that changes, so it says who could not be blocked
    // (spec 0047, AC-7).
    onSettled: (outcome, { person }) => {
      if (outcome !== "hidden") return;
      toast.show({
        id: personToastId(person.userId),
        message: BLOCK_COPY.notFound,
        tone: "error",
      });
    },
  });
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

  const update = updateMessage(query.error);

  async function pull() {
    const { isError, error } = await query.refetch();
    if (isError && people.length > 0) {
      toast.show({
        id: `people-${list}`,
        message: updateMessage(error) ?? FOLLOW_COPY.listFailed,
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
        title={update ?? FOLLOW_COPY.listFailedTitle}
        description={update ? undefined : FOLLOW_COPY.listFailed}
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
            message={update ?? FOLLOW_COPY.listFailed}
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
          menu={menu}
          onOpen={() => open(item)}
          write={write}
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
 * holds no state of its own, since the list recycles its rows. The "..." button
 * stays on while a write about the person runs, unlike the others (spec 0047,
 * AC-15).
 */
function PersonRow({
  person,
  actions,
  menu,
  onOpen,
  write,
}: {
  person: V1ListedPerson;
  actions: readonly PersonAction[];
  menu?: boolean;
  onOpen: () => void;
  write: (write: FollowWrite) => void;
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
          <View className="flex-row flex-wrap items-center gap-2">
            {actions.map((action) => (
              <PlatformButton
                key={action.action}
                label={action.label}
                accessibilityLabel={action.spoken(person.username)}
                disabled={busy}
                onPress={() => runPersonAction(action, person, write)}
              />
            ))}
            {menu ? <RowMenu person={person} write={write} /> : null}
          </View>
        </View>
      </GroupedSurface>
    </View>
  );
}

/** The row's "..." button (spec 0047, AC-2). */
function RowMenu({
  person,
  write,
}: {
  person: V1ListedPerson;
  write: (write: FollowWrite) => void;
}) {
  const items = usePersonMenuItems(person, write);
  return (
    <PersonMenu
      label={BLOCK_COPY.menuSpoken(person.username)}
      personId={person.userId}
      items={items}
    />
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
