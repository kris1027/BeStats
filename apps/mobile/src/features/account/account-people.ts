import { formatCount } from "@bestats/core/format";
import { BLOCK_COPY, FOLLOW_COPY } from "@bestats/core/people/follow";
import { useQueryClient } from "@tanstack/react-query";
import { useIsFocused, useRouter } from "expo-router";
import { useEffect } from "react";
import type { GroupedRow } from "@/features/account/native/grouped-rows-props";
import {
  refreshWaitingRequests,
  useWaitingRequests,
} from "@/features/people/follows";

/**
 * Account's Follow requests, Followers, Following and Blocked rows (spec 0046,
 * AC-8; spec 0047, AC-10). Without a username nobody can follow the caller, but
 * they can still block, so Blocked stands alone. The
 * number is the Account tab badge's own query, read again when Account opens
 * and it is old (AC-15); with none waiting, or no answer yet, there is no
 * number, never a guessed zero.
 */
export function usePeopleRows(signedIn: boolean, named: boolean): GroupedRow[] {
  const router = useRouter();
  const client = useQueryClient();
  const waiting = useWaitingRequests(signedIn) ?? 0;
  const focused = useIsFocused();
  useEffect(() => {
    if (focused) refreshWaitingRequests(client);
  }, [focused, client]);
  const blocked = {
    label: BLOCK_COPY.blocked,
    onPress: () => router.push("/account/blocked"),
  };
  if (!named) return [blocked];
  return [
    {
      label: FOLLOW_COPY.requests,
      value: waiting > 0 ? formatCount(waiting) : undefined,
      spoken: FOLLOW_COPY.requestsSpoken(waiting),
      onPress: () => router.push("/account/follow-requests"),
    },
    {
      label: FOLLOW_COPY.followers,
      onPress: () => router.push("/account/followers"),
    },
    {
      label: FOLLOW_COPY.following,
      onPress: () => router.push("/account/following"),
    },
    blocked,
  ];
}
