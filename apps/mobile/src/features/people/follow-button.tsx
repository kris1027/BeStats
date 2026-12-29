import type { V1Profile } from "@bestats/core/api/v1/profile";
import {
  FOLLOW_BUTTON,
  FOLLOW_COPY,
  FOLLOW_QUESTIONS,
} from "@bestats/core/people/follow";
import { useQueryClient } from "@tanstack/react-query";
import { useIsFocused, useNavigation, useRouter } from "expo-router";
import { useEffect, useEffectEvent } from "react";
import { AccessibilityInfo, View } from "react-native";
import { profileKey } from "@/features/account/account";
import { askFirst } from "@/features/people/ask-first";
import type { OtherProfile } from "@/features/people/follow-cache";
import { useFollowBusy, useFollowWrite } from "@/features/people/follows";
import {
  rememberFollow,
  takeWaitingFollow,
} from "@/features/people/waiting-follow";
import { useSession } from "@/lib/session";
import { PlatformButton } from "@/ui/native/platform-button";

/**
 * Follow, Requested or Following on someone's profile (spec 0046, AC-1 to
 * AC-3). It reads `myFollow` alone, never a visibility, and keeps the old value
 * with a spinner until the database answers (AGENTS.md section 11). Only Follow
 * is filled, so the filled button always means "not following yet".
 *
 * Unfollowing a private person asks first, since only they can let the viewer
 * back in; every other tap acts at once.
 *
 * A follow that needs the viewer's own visibility choice opens the sheet over
 * this page and is sent when the page has focus again, if a choice was made
 * (AC-5). Leaving the page before the answer opens nothing.
 */
export function FollowButton({ profile }: { profile: OtherProfile }) {
  const client = useQueryClient();
  const router = useRouter();
  const navigation = useNavigation();
  const focused = useIsFocused();
  const { session } = useSession();
  const { userId, username, myFollow } = profile;
  const person = { userId, username };
  const busy = useFollowBusy(userId);
  const write = useFollowWrite({
    onNeedsChoice: (follow) => {
      // Asked at the answer, not at the tap: the page may be gone by then.
      if (!navigation.isFocused()) return;
      rememberFollow(follow);
      router.push("/visibility-choice");
    },
    onSettled: (outcome) => {
      const state =
        outcome === "following" || outcome === "requested"
          ? outcome
          : outcome === "done"
            ? "none"
            : null;
      if (state) {
        AccessibilityInfo.announceForAccessibility(
          FOLLOW_BUTTON[state].spoken(username),
        );
      }
    },
  });

  const onFocus = useEffectEvent(() => {
    const by = session?.user.id;
    if (!by || !takeWaitingFollow({ by, userId })) return;
    if (client.getQueryData<V1Profile>(profileKey)?.visibilityChosen) {
      write({ action: "follow", person });
    }
  });
  useEffect(() => {
    if (focused) onFocus();
  }, [focused]);

  function press() {
    if (myFollow === "none") return write({ action: "follow", person });
    const unfollow = () => write({ action: "unfollow", person });
    if (myFollow === "following" && profile.visibility === "private") {
      askFirst(FOLLOW_QUESTIONS.unfollowPrivate(username), unfollow);
    } else {
      unfollow();
    }
  }

  const button = FOLLOW_BUTTON[myFollow];
  return (
    // A row, since a filled button takes its share of one.
    <View className="flex-row">
      <PlatformButton
        fill
        variant={myFollow === "none" ? "primary" : "glass"}
        label={button.label}
        accessibilityLabel={
          busy ? FOLLOW_COPY.savingSpoken(username) : button.spoken(username)
        }
        hint={"hint" in button ? button.hint : undefined}
        busy={busy}
        onPress={press}
      />
    </View>
  );
}
