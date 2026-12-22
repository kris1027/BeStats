import {
  PROFILE_CARD_COPY,
  type ProfileCountsState,
  profileCardSummary,
} from "@bestats/core/auth/messages";
import { RETRY_ACTION_LABEL } from "@bestats/core/tracking/messages";
import { View } from "react-native";
import { ProfileHeader } from "@/features/people/profile-header";
import { ProfileStatStrip } from "@/features/people/profile-stat-strip";
import { PlatformButton } from "@/ui/native/platform-button";
import { Text } from "@/ui/text";

/** What the card draws, worked out by `useProfileCard`. */
export type ProfileCardModel = {
  username: string;
  email: string | null;
  badge: string;
  state: ProfileCountsState;
  onRetry: () => void;
};

/**
 * Your profile as others see it, at the top of Account (spec 0045, AC-1). The
 * header and the counts are one element for a screen reader, so the profile is
 * heard once as a sentence; Retry sits beside it, not inside, or it could not
 * be reached (AC-9). The card opens nothing yet, so it has no press feedback.
 * It draws no surface: the native section around it is the plate
 * (packages/core/AGENTS.md, Design rules).
 */
export function ProfileCard({ card }: { card: ProfileCardModel }) {
  const { state } = card;
  const untracked =
    state.kind === "ready" &&
    state.counts.moviesWatched === 0 &&
    state.counts.episodesWatched === 0 &&
    state.counts.showsTracked === 0 &&
    state.counts.gamesFinished === 0;
  return (
    <View className="gap-3 py-2">
      <View
        accessible
        accessibilityLabel={profileCardSummary(card)}
        className="gap-3"
      >
        <ProfileHeader
          username={card.username}
          secondary={card.email}
          badge={card.badge}
          state={state}
        />
        <ProfileStatStrip state={state} />
      </View>
      {state.kind === "error" ? (
        <View className="flex-row">
          <PlatformButton label={RETRY_ACTION_LABEL} onPress={card.onRetry} />
        </View>
      ) : null}
      {untracked ? (
        <Text className="text-sm text-text-secondary">
          {PROFILE_CARD_COPY.empty}
        </Text>
      ) : null}
    </View>
  );
}
