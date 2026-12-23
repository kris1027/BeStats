import {
  PROFILE_CARD_COPY,
  type ProfileCountsState,
  profileCardSummary,
} from "@bestats/core/people/profile-card";
import { PROFILE_PAGE_COPY } from "@bestats/core/people/profile-page";
import { RETRY_ACTION_LABEL } from "@bestats/core/tracking/messages";
import { Pressable, View } from "react-native";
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
  /** Nothing marked yet, so the card says how to fill it in. */
  empty: boolean;
  onRetry: () => void;
  /** Opens the profile page others see. */
  onOpen: () => void;
};

/**
 * Your profile as others see it, at the top of Account (spec 0045, AC-1). The
 * header and the counts are one element for a screen reader, so the profile is
 * heard once as a sentence; Retry sits beside it, not inside, or it could not
 * be reached (AC-9). It is a button that opens your own profile page, with a
 * chevron to say so (spec 0044, build plan step 6).
 * It draws no surface: the native section around it is the plate
 * (packages/core/AGENTS.md, Design rules).
 */
export function ProfileCard({ card }: { card: ProfileCardModel }) {
  const { state } = card;
  return (
    <View className="gap-3 py-2">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={profileCardSummary(card)}
        accessibilityHint={PROFILE_PAGE_COPY.opensOwn}
        onPress={card.onOpen}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
        className="min-h-11 gap-3"
      >
        <ProfileHeader
          username={card.username}
          secondary={card.email}
          badge={card.badge}
          state={state}
          opens
        />
        <ProfileStatStrip state={state} />
      </Pressable>
      {state.kind === "error" ? (
        <View className="flex-row">
          <PlatformButton label={RETRY_ACTION_LABEL} onPress={card.onRetry} />
        </View>
      ) : null}
      {card.empty ? (
        <Text className="text-sm text-text-secondary">
          {PROFILE_CARD_COPY.empty}
        </Text>
      ) : null}
    </View>
  );
}
