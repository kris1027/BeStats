import {
  LIBRARY_LIST_FAILED,
  RETRY_ACTION_LABEL,
} from "@bestats/core/tracking/messages";
import type { ReactNode } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { GRID } from "@/ui/grid-layout";
import { PlatformButton } from "@/ui/native/platform-button";
import { PosterCardSkeleton } from "@/ui/skeleton";
import { Text } from "@/ui/text";

const { columns: COLUMNS, gutter: GUTTER, gap: GAP } = GRID;
/** The skeleton's cards, one id per column, so each keeps a stable key. */
const SKELETON_COLUMNS = Array.from({ length: COLUMNS }, (_, i) => i);

/**
 * Two rows of pulsing poster cards under the pills while the first page
 * loads (prompts/mobile-library-tabs.md at v0.0.105, decision 7;
 * prompts/mobile-look-library.md at v0.0.105, decision 9), at the grid's own size so
 * nothing shifts when the cards arrive. The skeletons are hidden from screen
 * readers; this view announces the wait once by its label (AGENTS.md
 * section 3, loading states).
 */
export function LibrarySkeleton({
  width,
  label,
}: {
  width: number;
  label: string;
}) {
  return (
    <View
      accessible
      accessibilityLabel={label}
      accessibilityRole="progressbar"
      className="gap-5"
    >
      {[0, 1].map((row) => (
        <View
          key={row}
          style={{ gap: GAP, paddingHorizontal: GUTTER }}
          className="flex-row"
        >
          {SKELETON_COLUMNS.map((column) => (
            <PosterCardSkeleton key={column} width={width} />
          ))}
        </View>
      ))}
    </View>
  );
}

/**
 * A state drawn before the list exists (the session load, signed out) inside
 * a scroll view, so UIKit insets it as it does the list
 * (prompts/mobile-look-library.md at v0.0.105, decision 8), padded like the list so it
 * starts below the pinned switch (prompts/mobile-media-switch-glass.md at v0.0.105,
 * requirement 6; AGENTS.md section 3).
 */
export function PreListState({
  paddingTop,
  children,
}: {
  paddingTop: number;
  children: ReactNode;
}) {
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ flexGrow: 1, paddingTop }}
    >
      {children}
    </ScrollView>
  );
}

/**
 * The list's footer: a spinner while the next page loads, or its own failure
 * with Retry, since a failed next page never fails the cards already shown
 * (AGENTS.md section 11, no false success). A profile page passes its own
 * `message`, since the Library's says "your".
 */
export function LibraryFooter({
  loading,
  failed,
  onRetry,
  message = LIBRARY_LIST_FAILED,
}: {
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  message?: string;
}) {
  if (loading) {
    return (
      <ActivityIndicator className="py-6" accessibilityLabel="Loading more" />
    );
  }
  if (!failed) return null;
  return (
    <View accessibilityRole="alert" className="items-center gap-3 py-6">
      <Text className="text-text-secondary">{message}</Text>
      <PlatformButton label={RETRY_ACTION_LABEL} onPress={onRetry} />
    </View>
  );
}
