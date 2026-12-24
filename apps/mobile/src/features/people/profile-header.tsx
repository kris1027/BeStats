import type { V1ProfileCounts } from "@bestats/core/api/v1/people";
import { formatCount } from "@bestats/core/format";
import { PROFILE_CARD_COPY } from "@bestats/core/people/profile-card";
import { useWindowDimensions, View } from "react-native";
import { ChevronRightIcon } from "@/ui/icons";
import { Skeleton } from "@/ui/skeleton";
import { Text } from "@/ui/text";
import { isAccessibilityTextSize } from "@/ui/theme/font-scale";
import { PILL_FONT_SCALE_CAP } from "@/ui/theme/pill";
import { tokenColor } from "@/ui/theme/token-vars";

/**
 * The follow counts on their way, refused, or here: all a header needs, so a
 * private profile, which has no other counts, can use it too (spec 0044, AC-9).
 */
export type FollowCountsState =
  | { kind: "loading" }
  | { kind: "error" }
  | {
      kind: "ready";
      counts: Pick<V1ProfileCounts, "followerCount" | "followingCount">;
    };

/**
 * Who a profile belongs to (spec 0045, AC-12): the username, an optional line
 * under it, the visibility badge and the follow counts. Shared by the Account
 * card and a profile page, so it takes plain values and fetches nothing. The
 * badge is neutral, since no meaning colour stands for visibility
 * (packages/core/AGENTS.md, Design rules). A refused read drops the follow
 * counts rather than showing zeros (AGENTS.md section 11). At the
 * accessibility text sizes the badge goes under the name, which can then wrap.
 *
 * @param badge None for a person the viewer blocked, whose page shows the name
 *   alone (spec 0044, AC-10).
 * @param state None when the view has no follow counts at all.
 * @param opens Draws a chevron, on a header that is part of a button.
 */
export function ProfileHeader({
  username,
  secondary,
  badge,
  state,
  opens = false,
}: {
  username: string;
  secondary?: string | null;
  badge?: string | null;
  state?: FollowCountsState;
  opens?: boolean;
}) {
  const stacked = isAccessibilityTextSize(useWindowDimensions().fontScale);
  return (
    <View className="gap-2">
      <View
        className={stacked ? "items-start gap-2" : "flex-row items-start gap-3"}
      >
        <View className={stacked ? "gap-0.5" : "flex-1 gap-0.5"}>
          <Text className="text-xl font-bold text-foreground">{username}</Text>
          {secondary ? (
            <Text className="text-sm text-text-secondary">{secondary}</Text>
          ) : null}
        </View>
        {badge || opens ? (
          <View className="flex-row items-center gap-2">
            {badge ? <ProfileBadge>{badge}</ProfileBadge> : null}
            {opens ? (
              <ChevronRightIcon
                size={18}
                color={tokenColor("color-text-secondary")}
              />
            ) : null}
          </View>
        ) : null}
      </View>
      {!state || state.kind === "error" ? null : (
        <View className="flex-row flex-wrap gap-x-4 gap-y-1">
          <FollowCount
            label={PROFILE_CARD_COPY.followers}
            value={state.kind === "ready" ? state.counts.followerCount : null}
          />
          <FollowCount
            label={PROFILE_CARD_COPY.following}
            value={state.kind === "ready" ? state.counts.followingCount : null}
          />
        </View>
      )}
    </View>
  );
}

/** A small neutral badge: Public or Private, or You on your own search row. */
export function ProfileBadge({ children }: { children: string }) {
  return (
    <View className="rounded-full border border-border px-2.5 py-1">
      <Text
        maxFontSizeMultiplier={PILL_FONT_SCALE_CAP}
        className="text-xs font-semibold text-foreground"
      >
        {children}
      </Text>
    </View>
  );
}

/**
 * One follow count, label first so "Followers 1" reads right for one. Null is
 * still loading. Number and label stop growing together (spec 0045, AC-9).
 */
function FollowCount({
  label,
  value,
}: {
  label: string;
  value: number | null;
}) {
  return (
    <View className="flex-row items-center gap-1.5">
      <Text
        maxFontSizeMultiplier={PILL_FONT_SCALE_CAP}
        className="text-sm text-text-secondary"
      >
        {label}
      </Text>
      {value === null ? (
        <Skeleton inset shape="line" style={{ width: 24, height: 12 }} />
      ) : (
        <Text
          maxFontSizeMultiplier={PILL_FONT_SCALE_CAP}
          className="text-sm font-semibold text-foreground"
        >
          {formatCount(value)}
        </Text>
      )}
    </View>
  );
}
