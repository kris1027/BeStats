import type { V1ProfileCounts } from "@bestats/core/api/v1/people";
import { formatCount } from "@bestats/core/format";
import {
  PROFILE_CARD_COPY,
  type ProfileCountsState,
} from "@bestats/core/people/profile-card";
import { View } from "react-native";
import { GroupedSurface } from "@/ui/grouped-surface";
import { Skeleton } from "@/ui/skeleton";
import { STAT_CELL, StatLabel, StatRow, StatValue } from "@/ui/stat-cell";
import { Text } from "@/ui/text";

/** The four tracking counts in the order every profile shows them. */
const CELLS: readonly { key: keyof V1ProfileCounts; label: string }[] = [
  { key: "moviesWatched", label: PROFILE_CARD_COPY.movies },
  { key: "episodesWatched", label: PROFILE_CARD_COPY.episodes },
  { key: "showsTracked", label: PROFILE_CARD_COPY.shows },
  { key: "gamesFinished", label: PROFILE_CARD_COPY.games },
];

/**
 * A profile's four tracking counts in one row (spec 0045, AC-12), built from
 * the same cells as the title page's strip. Shared by the Account card and a
 * profile page. A refused read shows its line in the cells' place, never zeros
 * (AGENTS.md section 11); the caller puts Retry beside it, because the card
 * around this strip is one element for a screen reader (AC-9).
 *
 * @param surface Draws the strip's own flat panel, for a page. Off, a hairline
 *   parts it from the header, since Account's native section is already the
 *   plate (packages/core/AGENTS.md, Design rules).
 */
export function ProfileStatStrip({
  state,
  surface = false,
}: {
  state: ProfileCountsState;
  surface?: boolean;
}) {
  const body =
    state.kind === "error" ? (
      <Text
        className={surface ? "p-4 text-foreground" : "pt-3 text-foreground"}
      >
        {state.message ?? PROFILE_CARD_COPY.failed}
      </Text>
    ) : (
      <StatRow>
        {CELLS.map(({ key, label }) => (
          <View key={key} className={STAT_CELL}>
            {state.kind === "ready" ? (
              <StatValue numberOfLines={1}>
                {formatCount(state.counts[key])}
              </StatValue>
            ) : (
              <LoadingValue />
            )}
            <StatLabel>{label}</StatLabel>
          </View>
        ))}
      </StatRow>
    );
  return surface ? (
    <GroupedSurface>{body}</GroupedSurface>
  ) : (
    <View className="border-t border-border">{body}</View>
  );
}

/**
 * A count on its way: the skeleton over a blank value, which keeps the row's
 * height at every text size, so nothing jumps when the numbers arrive.
 */
function LoadingValue() {
  return (
    <View className="items-center justify-center">
      <StatValue>{"\u00a0"}</StatValue>
      <View className="absolute">
        <Skeleton inset shape="line" style={{ width: 36, height: 16 }} />
      </View>
    </View>
  );
}
