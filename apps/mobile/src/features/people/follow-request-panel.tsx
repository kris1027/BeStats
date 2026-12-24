import { FOLLOW_COPY, FOLLOW_QUESTIONS } from "@bestats/core/people/follow";
import { View } from "react-native";
import { askFirst } from "@/features/people/ask-first";
import type { OtherProfile } from "@/features/people/follow-cache";
import { useFollowBusy, useFollowWrite } from "@/features/people/follows";
import { GroupedSurface } from "@/ui/grouped-surface";
import { PlatformButton } from "@/ui/native/platform-button";
import { Text } from "@/ui/text";

/**
 * "anna asked to follow you" on the profile of someone whose request waits
 * (spec 0046, AC-7). Declining asks first here as in the list, since it cannot
 * be taken back from either. The panel goes when the server has answered.
 */
export function FollowRequestPanel({ profile }: { profile: OtherProfile }) {
  const { userId, username } = profile;
  const person = { userId, username };
  const busy = useFollowBusy(userId);
  const write = useFollowWrite();
  return (
    <GroupedSurface>
      <View className="gap-3 p-4">
        <Text className="text-base text-foreground">
          {FOLLOW_COPY.asked(username)}
        </Text>
        <View className="flex-row gap-3">
          <PlatformButton
            fill
            label={FOLLOW_COPY.approve}
            accessibilityLabel={FOLLOW_COPY.approveSpoken(username)}
            disabled={busy}
            onPress={() => write({ action: "approve", person })}
          />
          <PlatformButton
            fill
            label={FOLLOW_COPY.decline}
            accessibilityLabel={FOLLOW_COPY.declineSpoken(username)}
            disabled={busy}
            onPress={() =>
              askFirst(FOLLOW_QUESTIONS.decline(username), () =>
                write({ action: "decline", person }),
              )
            }
          />
        </View>
      </View>
    </GroupedSurface>
  );
}
