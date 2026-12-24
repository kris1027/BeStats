import { FOLLOW_COPY } from "@bestats/core/people/follow";
import { useWindowDimensions, View } from "react-native";
import {
  REQUEST_ACTIONS,
  runPersonAction,
} from "@/features/people/follow-actions";
import type { OtherProfile } from "@/features/people/follow-cache";
import { useFollowBusy, useFollowWrite } from "@/features/people/follows";
import { GroupedSurface } from "@/ui/grouped-surface";
import { PlatformButton } from "@/ui/native/platform-button";
import { Text } from "@/ui/text";
import { isAccessibilityTextSize } from "@/ui/theme/font-scale";

/**
 * "anna asked to follow you" on the profile of someone whose request waits
 * (spec 0046, AC-7). Declining asks first here as in the list, since it cannot
 * be taken back from either. The panel goes when the server has answered.
 *
 * At the accessibility text sizes the buttons stack, since half the width broke
 * "Approve" inside the word on Android (AC-20).
 */
export function FollowRequestPanel({ profile }: { profile: OtherProfile }) {
  const { userId, username } = profile;
  const person = { userId, username };
  const busy = useFollowBusy(userId);
  const write = useFollowWrite();
  const stacked = isAccessibilityTextSize(useWindowDimensions().fontScale);
  return (
    <GroupedSurface>
      <View className="gap-3 p-4">
        <Text className="text-base text-foreground">
          {FOLLOW_COPY.asked(username)}
        </Text>
        <View className={stacked ? "gap-3" : "flex-row gap-3"}>
          {/* Each in its own row, since a filled button takes its share of one. */}
          {REQUEST_ACTIONS.map((action) => (
            <View
              key={action.action}
              className={stacked ? "flex-row" : "flex-1 flex-row"}
            >
              <PlatformButton
                fill
                label={action.label}
                accessibilityLabel={action.spoken(username)}
                disabled={busy}
                onPress={() => runPersonAction(action, person, write)}
              />
            </View>
          ))}
        </View>
      </View>
    </GroupedSurface>
  );
}
