import type { V1Show } from "@bestats/core/api/v1/show";
import type { V1ShowTitleState } from "@bestats/core/api/v1/titles";
import {
  NEXT_EPISODE_MESSAGES,
  SHOW_PROGRESS_MESSAGES,
  SHOW_TRACKING_COPY,
} from "@bestats/core/tracking/messages";
import { View } from "react-native";
import { useShowTrackingWrite } from "@/features/tracking/title-writes";
import { PlatformButton } from "@/ui/native/platform-button";
import { Text } from "@/ui/text";

/**
 * The web's show tracking control and progress line (spec 0013): one toggle
 * between Plan to watch and Tracking. Stop tracking keeps every mark and
 * rating and offers Undo; a show another device already stopped is a quiet
 * success with no Undo (`lib/tracking/AGENTS.md`, Show tracking).
 */
export function ShowTracking({
  show,
  state,
}: {
  show: V1Show;
  state: V1ShowTitleState;
}) {
  const toggle = useShowTrackingWrite(show.id, show.name);

  return (
    <View className="gap-3">
      <View className="flex-row">
        <PlatformButton
          label={
            state.tracked
              ? SHOW_TRACKING_COPY.tracking
              : SHOW_TRACKING_COPY.plan
          }
          accessibilityLabel={
            state.tracked
              ? SHOW_TRACKING_COPY.stopLabel(show.name)
              : `${SHOW_TRACKING_COPY.plan}: ${show.name}`
          }
          pressed={state.tracked}
          onPress={() => toggle.mutate(!state.tracked)}
        />
      </View>
      <Progress progress={state.progress} />
    </View>
  );
}

/**
 * The progress line: aired regular episodes only, from the server's
 * `showProgress` (AGENTS.md section 9). A null progress means the catalog was
 * down, so it says so rather than inventing a count.
 */
function Progress({ progress }: { progress: V1ShowTitleState["progress"] }) {
  if (progress === null) {
    return (
      <Text className="text-sm text-text-secondary">
        {SHOW_PROGRESS_MESSAGES.unavailable}
      </Text>
    );
  }
  if (progress.kind === "none_aired") {
    return (
      <Text className="text-sm text-text-secondary">
        {SHOW_PROGRESS_MESSAGES.noneAired}
      </Text>
    );
  }
  const { watched, total, next } = progress;
  return (
    <View className="gap-2">
      <View
        accessible
        accessibilityLabel={SHOW_PROGRESS_MESSAGES.barLabel}
        accessibilityValue={{ min: 0, max: total, now: watched }}
        className="h-1.5 overflow-hidden rounded-full bg-glass-plate"
      >
        <View
          className="h-full rounded-full bg-score-personal"
          style={{ width: `${(watched / total) * 100}%` }}
        />
      </View>
      <View className="flex-row flex-wrap items-center gap-2">
        <Text className="text-sm text-text-secondary">
          {SHOW_PROGRESS_MESSAGES.counted(watched, total)}
        </Text>
        {next ? (
          <Text
            accessibilityLabel={NEXT_EPISODE_MESSAGES.accessible(
              next.seasonNumber,
              next.episodeNumber,
            )}
            className="text-sm font-semibold text-foreground"
          >
            Next{" "}
            {NEXT_EPISODE_MESSAGES.pill(next.seasonNumber, next.episodeNumber)}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
