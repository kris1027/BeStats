import { V1_ERROR_MESSAGES } from "@bestats/core/api/v1/errors";
import {
  type V1ListedPerson,
  type V1PeoplePage,
  v1FollowActionOkSchema,
  v1FollowOkSchema,
  v1PeoplePageSchema,
} from "@bestats/core/api/v1/people";
import { FOLLOW_COPY } from "@bestats/core/people/follow";
import { RETRY_ACTION_LABEL } from "@bestats/core/tracking/messages";
import {
  notifyManager,
  type QueryClient,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { AccessibilityInfo, AppState } from "react-native";
import {
  fetchProfile,
  profileKey,
  profileSummaryKey,
} from "@/features/account/account";
import { holdVisibilitySheet } from "@/features/account/visibility-gate-signals";
import {
  FOLLOW_ACTIONS,
  type FollowAction,
  type FollowOutcome,
  leaveLists,
  reloadLists,
  settleProfiles,
} from "@/features/people/follow-cache";
import { followKeys, type PeopleListName } from "@/features/people/people";
import {
  confirmedWriteHaptic,
  refusedWriteHaptic,
} from "@/features/tracking/haptics";
import { ApiError, apiRequest } from "@/lib/api";
import {
  PEOPLE_QUERY_KIND,
  PRIVATE_QUERY_ROOT,
  STALE_MS,
} from "@/lib/query-client";
import { useSession } from "@/lib/session";
import { useToast } from "@/ui/toast";

/**
 * One of the caller's lists of people, 50 a page with infinite scroll (spec
 * 0046, AC-9; spec 0047, AC-11).
 */
export function useFollowList(list: PeopleListName, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: followKeys.list(list),
    queryFn: ({ pageParam }) =>
      apiRequest(`/api/v1/me/${list}?page=${pageParam}`, v1PeoplePageSchema, {
        auth: true,
      }),
    initialPageParam: 1,
    getNextPageParam: (last: V1PeoplePage) => last.nextPage ?? undefined,
    enabled,
  });
}

/**
 * How many requests wait, for the Account tab's badge and the Account row. It
 * is the first page of the Follow requests list itself, so the three can never
 * disagree (AC-14). Undefined until the first answer, and signed out.
 */
export function useWaitingRequests(enabled: boolean): number | undefined {
  const { data } = useFollowList("follow-requests", enabled);
  return enabled ? data?.pages[0]?.total : undefined;
}

/**
 * Reads the waiting requests again, only when they are old (AC-15). Their age
 * comes from the clock: the `stale` filter waits for a timer, and Android runs
 * none in the background, so on return it would still call an old answer fresh.
 */
export function refreshWaitingRequests(client: QueryClient): void {
  void client.refetchQueries(
    {
      queryKey: followKeys.list("follow-requests"),
      type: "active",
      predicate: (query) => query.isStaleByTime(STALE_MS),
    },
    { cancelRefetch: false },
  );
}

/**
 * Refreshes the badge when the app returns to the front. This one query alone:
 * turning on focus refetching for the whole app would spend profile lookups
 * (spec 0046, Mobile design).
 */
export function useRefreshRequestsOnReturn(): void {
  const client = useQueryClient();
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refreshWaitingRequests(client);
    });
    return () => subscription.remove();
  }, [client]);
}

const FOLLOW_WRITES = [
  PRIVATE_QUERY_ROOT,
  PEOPLE_QUERY_KIND,
  "follow-write",
] as const;

export type FollowWrite = {
  action: FollowAction;
  person: V1ListedPerson;
  /**
   * Said aloud once the server confirms, for a control that goes away with its
   * row or panel (AC-20). It travels with the write, since the list can change
   * its buttons before the answer comes.
   */
  said?: string;
};

type SentWrite = FollowWrite & {
  /** Who tapped, so the visibility sheet is held for them alone. */
  by: string;
};

/**
 * How a sent write ended: settled by the server, or a follow that needs a
 * visibility choice or a username first, which wrote nothing (AC-5).
 */
type SentOutcome = FollowOutcome | "needs-choice" | "needs-username";

/** Sends one action to its own route. */
function request<T>(
  action: FollowAction,
  userId: string,
  schema: Parameters<typeof apiRequest<T>>[1],
): Promise<T> {
  const { method, list } = FOLLOW_ACTIONS[action].route;
  return apiRequest(`/api/v1/me/${list}/${userId}`, schema, {
    method,
    auth: true,
  });
}

/** A person's one toast, whichever control about them it speaks for. */
export const personToastId = (userId: string) => `follow-${userId}`;

const reasonOf = (error: unknown) =>
  error instanceof ApiError ? error.reason : undefined;
const codeOf = (error: unknown) =>
  error instanceof ApiError ? error.code : undefined;

/** Whether this refusal means the person cannot be found, an outcome. */
const isHidden = (action: FollowAction, error: unknown) =>
  FOLLOW_ACTIONS[action].hiddenBy?.some(
    (refusal) => refusal === codeOf(error) || refusal === reasonOf(error),
  ) ?? false;

/**
 * Whether the session that sent this write is still the one signed in. Sign out
 * empties the mutation cache, so a write that is gone from it outlived its user.
 */
const isCurrent = (client: QueryClient, write: SentWrite) =>
  client
    .getMutationCache()
    .findAll({ mutationKey: FOLLOW_WRITES })
    .some(({ state }) => state.variables === write);

/** Ends such a write as a 401 does: nothing changes and nothing is said. */
const sessionEnded = () =>
  new ApiError(401, "unauthenticated", V1_ERROR_MESSAGES.unauthenticated);

/**
 * One send of a follow. Someone who cannot be followed is an outcome here, not
 * an error, so the first send and the one after a choice made elsewhere both
 * change the page instead of showing a toast (spec 0046, AC-17).
 */
async function putFollow(userId: string): Promise<FollowOutcome> {
  try {
    const answer = await request("follow", userId, v1FollowOkSchema);
    return answer.follow;
  } catch (error) {
    if (isHidden("follow", error)) return "hidden";
    throw error;
  }
}

/**
 * Follow is always sent, and only a refusal asks why (spec 0046, Visibility
 * sheet). The gate is held first, so it cannot open a second sheet on the
 * reload. A choice made on another device sends the follow once more; a second
 * refusal is a plain failure, so this can never loop.
 *
 * The reload is part of the write, so it runs offline like one: a paused read
 * would keep the button on Saving and send the follow once back online, which
 * nobody asked for by then (AC-17). A read already out is stopped first, since
 * `fetchQuery` would join it, paused or older than the refusal.
 *
 * Each request takes whatever token is current, so the write must still belong
 * to this session before every step after the first: otherwise someone who
 * signed in meanwhile would send the last user's follow as their own (AGENTS.md
 * section 11).
 */
async function sendFollow(
  client: QueryClient,
  write: SentWrite,
): Promise<SentOutcome> {
  const { person, by } = write;
  try {
    return await putFollow(person.userId);
  } catch (error) {
    if (reasonOf(error) !== "profile_not_ready") throw error;
  }
  if (!isCurrent(client, write)) throw sessionEnded();
  holdVisibilitySheet(by);
  await client.cancelQueries({ queryKey: profileKey, exact: true });
  const profile = await client
    .fetchQuery({
      queryKey: profileKey,
      queryFn: fetchProfile,
      staleTime: 0,
      networkMode: "always",
    })
    .catch((error: unknown) => {
      if (codeOf(error) === "unauthenticated") throw error;
      throw new ApiError(0, "internal", FOLLOW_COPY.failed);
    });
  if (!isCurrent(client, write)) throw sessionEnded();
  if (!profile.username) return "needs-username";
  if (!profile.visibilityChosen) return "needs-choice";
  return putFollow(person.userId);
}

async function send(
  client: QueryClient,
  write: SentWrite,
): Promise<SentOutcome> {
  if (write.action === "follow") return sendFollow(client, write);
  try {
    await request(write.action, write.person.userId, v1FollowActionOkSchema);
    return "done";
  } catch (error) {
    if (reasonOf(error) === "request_gone") return "gone";
    // Someone who cannot be blocked is an outcome, as for a refused follow, so
    // the page changes instead of showing a toast (spec 0047, AC-7).
    if (isHidden(write.action, error)) return "hidden";
    throw error;
  }
}

/**
 * Whether a write about this person is running, wherever it was started. The
 * same profile can be open in two tabs and in a list, so the lock belongs to
 * the person, and two opposite writes never race.
 */
function isWriting(client: QueryClient, userId: string): boolean {
  return client
    .getMutationCache()
    .findAll({ mutationKey: FOLLOW_WRITES, status: "pending" })
    .some(
      ({ state }) =>
        (state.variables as SentWrite | undefined)?.person.userId === userId,
    );
}

/**
 * `isWriting`, followed live, for the controls to turn off (AC-2, AC-10). News
 * is passed on after the render that made it, as the library's own
 * `useMutationState` does: `useMutation` tells the cache while its component
 * renders, and React refuses an update to another component there.
 */
export function useFollowBusy(userId: string): boolean {
  const client = useQueryClient();
  return useSyncExternalStore(
    (listener) =>
      client.getMutationCache().subscribe(notifyManager.batchCalls(listener)),
    () => isWriting(client, userId),
  );
}

/**
 * Sends one follow or block action and settles the app on the server's answer
 * (specs 0046 and 0047). Nothing on screen moves before it (AGENTS.md section 11, no false
 * success), unlike a tracking write, since only the database knows whether a
 * follow becomes Following or Requested. A failure keeps the last confirmed
 * state and shows the server's words; only a write that never reached the
 * server offers Retry, and nothing is sent again by itself (AC-17). A new write
 * closes that person's earlier toast, so an old Retry never undoes it.
 *
 * The counts and lists reload after a failure too, since a write that timed out
 * may still have been saved. Sign out empties the mutation cache, so a write
 * that is no longer in it belongs to a session that ended: it changes nothing,
 * says nothing and cannot be retried for the next user.
 *
 * @param options.onNeedsChoice A follow refused until the user picks who sees
 *   their profile.
 * @param options.onSettled The server's answer, for the button to announce.
 */
export function useFollowWrite(
  options: {
    onNeedsChoice?: (write: { by: string; userId: string }) => void;
    onSettled?: (outcome: FollowOutcome, write: FollowWrite) => void;
  } = {},
): (write: FollowWrite) => void {
  const client = useQueryClient();
  const toast = useToast();
  const { session } = useSession();
  const by = session?.user.id;
  const retry = useRef<(write: SentWrite) => void>(() => {});

  const complain = (
    write: SentWrite,
    message: string,
    action?: { label: string; onPress: () => void },
  ) =>
    toast.show({
      id: personToastId(write.person.userId),
      message,
      tone: "error",
      action,
    });
  const reload = ({ action }: SentWrite) => {
    void client.invalidateQueries({ queryKey: profileSummaryKey });
    reloadLists(client, action);
  };

  const { mutate } = useMutation({
    mutationKey: FOLLOW_WRITES,
    mutationFn: (write: SentWrite) => send(client, write),
    onSuccess: async (outcome, write) => {
      if (!isCurrent(client, write)) return;
      const { action, person } = write;
      if (outcome === "needs-username") {
        refusedWriteHaptic();
        complain(write, FOLLOW_COPY.noUsername);
        return;
      }
      if (outcome === "needs-choice") {
        options.onNeedsChoice?.({ by: write.by, userId: person.userId });
        return;
      }
      await settleProfiles(client, person, action, outcome);
      if (outcome === "gone") {
        refusedWriteHaptic();
        complain(write, FOLLOW_COPY.gone);
      } else if (outcome === "hidden") {
        // No toast: the page looks the person up and changes itself (AC-17),
        // and a list, which has no such page, says it in `onSettled`.
        refusedWriteHaptic();
      } else {
        confirmedWriteHaptic();
        await leaveLists(client, person.userId, action);
        if (write.said) AccessibilityInfo.announceForAccessibility(write.said);
      }
      reload(write);
      options.onSettled?.(outcome, write);
    },
    onError: (error, write) => {
      if (codeOf(error) === "unauthenticated" || !isCurrent(client, write))
        return;
      refusedWriteHaptic();
      const key = complain(
        write,
        error instanceof ApiError ? error.message : FOLLOW_COPY.failed,
        codeOf(error) === "network"
          ? {
              label: RETRY_ACTION_LABEL,
              onPress: () => {
                toast.dismiss(key);
                if (isCurrent(client, write)) retry.current(write);
              },
            }
          : undefined,
      );
      reload(write);
    },
  });

  const start = (write: SentWrite) => {
    if (isWriting(client, write.person.userId)) return;
    toast.dismiss(personToastId(write.person.userId));
    mutate(write);
  };
  useEffect(() => {
    retry.current = start;
  });

  return (write) => {
    if (by) start({ ...write, by });
  };
}
