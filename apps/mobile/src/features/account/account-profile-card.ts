import type { V1Profile } from "@bestats/core/api/v1/profile";
import {
  hasTrackedNothing,
  profileBadge,
} from "@bestats/core/people/profile-card";
import { useQueryClient } from "@tanstack/react-query";
import { useIsFocused, useRouter } from "expo-router";
import { useEffect } from "react";
import {
  profileSummaryKey,
  useProfileSummary,
} from "@/features/account/account";
import type { ProfileCardModel } from "@/features/account/profile-card";
import { updateMessage } from "@/lib/api";

/**
 * The profile card's rules (spec 0045): null with no username, since there is
 * no profile to show yet (AC-4). The badge comes from the profile read, which
 * changes only once the server confirmed a choice (AC-3), and the counts from
 * their own read, so losing them never takes the rest of Account down (AC-6).
 *
 * Cached counts win over a failed refetch. With none, a read that is paused
 * offline counts as failed, or its skeleton would never end; a refused read
 * never becomes zeros (AGENTS.md section 11).
 *
 * The native tabs keep Account mounted, so a write on another device would
 * never show: coming back to the tab refetches, but only counts past the
 * app's stale time (AC-8).
 */
export function useProfileCard(
  profile: V1Profile | undefined,
  email: string | null,
): ProfileCardModel | null {
  const username = profile?.username ?? null;
  const summary = useProfileSummary(username !== null);
  const client = useQueryClient();
  const router = useRouter();
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    void client.refetchQueries(
      { queryKey: profileSummaryKey, type: "active", stale: true },
      { cancelRefetch: false },
    );
  }, [focused, client]);

  if (!profile || username === null) return null;
  return {
    username,
    email,
    badge: profileBadge(profile),
    state: summary.data
      ? { kind: "ready", counts: summary.data }
      : summary.isError || summary.isPaused
        ? { kind: "error", message: updateMessage(summary.error) ?? undefined }
        : { kind: "loading" },
    empty: summary.data !== undefined && hasTrackedNothing(summary.data),
    onRetry: () => void summary.refetch(),
    onOpen: () =>
      router.push({ pathname: "/users/[username]", params: { username } }),
  };
}
