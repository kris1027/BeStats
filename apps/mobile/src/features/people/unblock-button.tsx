import type { V1ListedPerson } from "@bestats/core/api/v1/people";
import { FOLLOW_COPY } from "@bestats/core/people/follow";
import { View } from "react-native";
import {
  runPersonAction,
  UNBLOCK_ACTION,
} from "@/features/people/follow-actions";
import { useFollowBusy, useFollowWrite } from "@/features/people/follows";
import { PlatformButton } from "@/ui/native/platform-button";

/**
 * Unblock on the profile of someone the viewer blocked, where Follow would be
 * (spec 0047, AC-8). It is never the filled button, which always means "not
 * following yet" (`follow-button.tsx`). Once confirmed the page looks the person
 * up again and shows what comes back (AC-9).
 */
export function UnblockButton({ userId, username }: V1ListedPerson) {
  const busy = useFollowBusy(userId);
  const write = useFollowWrite();
  return (
    // A row, since a filled button takes its share of one.
    <View className="flex-row">
      <PlatformButton
        fill
        label={UNBLOCK_ACTION.label}
        accessibilityLabel={
          busy
            ? FOLLOW_COPY.savingSpoken(username)
            : UNBLOCK_ACTION.spoken(username)
        }
        busy={busy}
        onPress={() =>
          runPersonAction(UNBLOCK_ACTION, { userId, username }, write)
        }
      />
    </View>
  );
}
