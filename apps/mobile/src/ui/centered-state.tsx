import { ACCOUNT_COPY } from "@bestats/core/auth/messages";
import { SIGN_IN_ACTION_LABEL } from "@bestats/core/tracking/messages";
import { useCanGoBack, useRouter } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";
import { GroupedSurface } from "@/ui/grouped-surface";
import { InboxIcon, TriangleAlertIcon, UserRoundIcon } from "@/ui/icons";
import { PlatformButton } from "@/ui/native/platform-button";
import {
  NativeStatePanel,
  nativeStatePanelAvailable,
} from "@/ui/native/state-panel";
import type { StatePanelTone } from "@/ui/native/state-panel-props";
import { Text } from "@/ui/text";
import { tokenColor } from "@/ui/theme/token-vars";
import { AccountSkeleton, PageSkeleton, PosterGridSkeleton } from "./skeleton";

/** Each loading layout's skeleton, so a new screen shape is one entry. */
const SKELETONS = {
  page: PageSkeleton,
  grid: PosterGridSkeleton,
  account: AccountSkeleton,
} as const;

/**
 * A whole screen's loading state: skeletons in the shape of what is coming,
 * a grid of posters for a list or search, Account's panels, a generic page,
 * or a feature's own skeleton passed as `children` (a title page's hero,
 * `TitleSkeleton`, which `ui/` cannot import)
 * (prompts/mobile-web-parity-foundation.md at v0.0.105, AC-5). The skeletons are hidden
 * from screen readers; this view announces the wait once by its label, so it
 * is never silent (AGENTS.md section 3).
 */
export function LoadingState({
  label,
  layout = "page",
  children,
}: {
  label: string;
  layout?: keyof typeof SKELETONS;
  /** A skeleton drawn in place of the layout's own. */
  children?: ReactNode;
}) {
  const Skeleton = SKELETONS[layout];
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      className="flex-1"
    >
      {children ?? <Skeleton />}
    </View>
  );
}

type StateProps = {
  title: string;
  description?: string;
  /** The button under the text: Retry, Sign in, Clear filters. */
  action?: { label: string; onPress: () => void };
  tone?: StatePanelTone;
};

/** Each tone's icon, as the web's `StatePanel`. */
const ICONS = {
  empty: InboxIcon,
  error: TriangleAlertIcon,
  "signed-out": UserRoundIcon,
} as const;

/** The way out an error panel offers when its screen gives none. */
export const GO_BACK_LABEL = "Go back";

/** The way out when there is no screen to go back to, as after a deep link. */
export const GO_HOME_LABEL = "Go to Home";

/**
 * The web's `StatePanel` as the platform's own view
 * (prompts/mobile-native-state-panel.md at v0.0.105): Apple's `ContentUnavailableView`
 * on iOS 17 and later, a Material card on Android, and the flat grouped panel
 * on iOS 16, which has no such view. This component keeps the rules. An
 * error is announced as an alert, so a failed read is never silent
 * (AGENTS.md section 11), and it is never a dead end (a dead end
 * is a bug): with no action of its own it offers Go back, or Go
 * to Home when it was opened with nothing under it, such as from a deep link.
 */
export function StatePanel({
  title,
  description,
  action,
  tone = "empty",
}: StateProps) {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const Icon = ICONS[tone];
  const way =
    action ??
    (tone === "error"
      ? canGoBack
        ? { label: GO_BACK_LABEL, onPress: () => router.back() }
        : { label: GO_HOME_LABEL, onPress: () => router.replace("/") }
      : undefined);

  if (nativeStatePanelAvailable()) {
    return (
      <View
        accessibilityRole={tone === "error" ? "alert" : undefined}
        testID="state-panel"
        className="px-4 py-6"
      >
        <NativeStatePanel
          tone={tone}
          title={title}
          description={description}
          action={way}
        />
      </View>
    );
  }

  return (
    <View className="px-4 py-6">
      <GroupedSurface
        testID="state-panel"
        accessibilityRole={tone === "error" ? "alert" : undefined}
        className="items-center gap-4 px-6 py-10"
      >
        <View className="size-16 items-center justify-center rounded-full bg-muted">
          <Icon size={32} color={tokenColor("color-muted-foreground")} />
        </View>
        <View className="items-center gap-2">
          <Text className="text-center text-lg font-semibold leading-tight text-foreground">
            {title}
          </Text>
          {description ? (
            <Text className="text-center text-[15px] leading-relaxed text-muted-foreground">
              {description}
            </Text>
          ) : null}
        </View>
        {way ? (
          <View className="pt-1">
            <PlatformButton label={way.label} onPress={way.onPress} />
          </View>
        ) : null}
      </GroupedSurface>
    </View>
  );
}

/**
 * A whole screen's signed out state: "You're not signed in", one line on what
 * signing in gives, and Sign in, which opens the modal over this screen
 * (AGENTS.md section 3, every view has a signed out state). `children` sit
 * under it, such as the Account tab's Create an account.
 */
export function SignedOutState({
  description,
  children,
}: {
  description: string;
  children?: ReactNode;
}) {
  const router = useRouter();
  return (
    <View className="flex-1 gap-3">
      <StatePanel
        tone="signed-out"
        title={ACCOUNT_COPY.signedOutTitle}
        description={description}
        action={{
          label: SIGN_IN_ACTION_LABEL,
          onPress: () => router.push("/sign-in"),
        }}
      />
      {children}
    </View>
  );
}
