import type { V1Show } from "@bestats/core/api/v1/show";
import type { V1ShowTitleState } from "@bestats/core/api/v1/titles";
import { formatCalculatedRating } from "@bestats/core/format";
import { SHOW_TRACKING_COPY } from "@bestats/core/tracking/messages";
import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { View } from "react-native";
import { SegmentFrame, TrackingBlock } from "@/features/titles/status-control";
import { UpNextCard } from "@/features/titles/up-next-card";
import { useShowTrackingWrite } from "@/features/tracking/title-writes";
import { PlatformButton } from "@/ui/native/platform-button";

/**
 * A show's stat strip, tracking toggle and Up next card
 * (prompts/media-detail-redesign.md, decisions 6 to 8). Tracking is the only
 * hand set choice a show has (`lib/tracking/AGENTS.md`, Show tracking), so
 * it is one toggle, Track show and Tracking, never a status segment that
 * would imply a stored plan. Stop tracking keeps every mark and rating and
 * offers Undo; a show another device already stopped is a quiet success
 * with no Undo. The user's cell is the calculated show rating, display only
 * (AGENTS.md section 9).
 */
export function ShowTracking({
  show,
  signedIn,
  state,
  community,
  size,
}: {
  show: V1Show;
  signedIn: boolean;
  state: UseQueryResult<V1ShowTitleState>;
  community: ReactNode;
  size: ReactNode;
}) {
  const toggle = useShowTrackingWrite(show.id, show.name);

  return (
    <TrackingBlock
      signedIn={signedIn}
      state={state}
      community={community}
      size={size}
      personal={(data) => ({
        kind: "calculated",
        value: data.showRating,
        text: formatCalculatedRating(data.showRating),
      })}
      controls={(data) => (
        <View className="gap-3">
          <SegmentFrame label={`Tracking for ${show.name}`}>
            <PlatformButton
              fill
              label={
                data.tracked
                  ? SHOW_TRACKING_COPY.tracking
                  : SHOW_TRACKING_COPY.trackShow
              }
              accessibilityLabel={
                data.tracked
                  ? SHOW_TRACKING_COPY.stopLabel(show.name)
                  : `${SHOW_TRACKING_COPY.trackShow}: ${show.name}`
              }
              pressed={data.tracked}
              onPress={() => toggle.mutate(!data.tracked)}
            />
          </SegmentFrame>
          <UpNextCard show={show} state={data} />
        </View>
      )}
    />
  );
}
