import {
  RETRY_ACTION_LABEL,
  TRACKING_READ_FAILED,
} from "@bestats/core/tracking/messages";
import type { UseQueryResult } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";

import { updateMessage } from "@/lib/api";
import { PlatformButton } from "@/ui/native/platform-button";
import { Notice } from "@/ui/notice";
import { Skeleton } from "@/ui/skeleton";

/**
 * A tracking button's footprint: 44pt tall, sharing the row's width, as the
 * status buttons fill it (prompts/title-skeleton.md, decision 6).
 */
const BUTTON_SKELETON = { height: 44, flex: 1 } as const;

/**
 * What a title screen shows where its tracking controls go, before it has
 * the user's state: Sign in to track when signed out (the catalog is public,
 * so the screen still shows), button skeletons while the state loads (the
 * plan's AC-5: skeletons, not spinners), and the core
 * "Couldn't load your tracking" line with Retry when it fails. The controls
 * only ever start from the server's real state, never a guess (AGENTS.md
 * section 11).
 */
export function TrackingGate<T>({
  signedIn,
  state,
  children,
}: {
  signedIn: boolean;
  state: UseQueryResult<T>;
  children: (data: T) => ReactNode;
}) {
  const router = useRouter();
  if (!signedIn) {
    return (
      <PlatformButton
        variant="primary"
        label="Sign in to track"
        onPress={() => router.push("/sign-in")}
      />
    );
  }
  if (state.isPending) {
    return (
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Loading your tracking"
        className="flex-row flex-wrap gap-2"
      >
        <Skeleton shape="pill" style={BUTTON_SKELETON} />
        <Skeleton shape="pill" style={BUTTON_SKELETON} />
      </View>
    );
  }
  if (state.isError) {
    return (
      <View className="gap-3">
        <Notice
          tone="error"
          message={updateMessage(state.error) ?? TRACKING_READ_FAILED}
        />
        <PlatformButton
          label={RETRY_ACTION_LABEL}
          onPress={() => state.refetch()}
        />
      </View>
    );
  }
  return <>{children(state.data)}</>;
}
