import type { UseQueryResult } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";
import {
  PersonalCell,
  type PersonalCellView,
  StatStrip,
} from "@/features/titles/stat-strip";
import { TrackingGate } from "@/features/titles/tracking-gate";

/**
 * The status control's frame (prompts/media-detail-redesign.md, decision 7):
 * the platform's own buttons, one pressed, in one labelled row straight on
 * the page, with no panel behind them (the owner's call, 2026-12-13). Not the
 * native segmented picker, since tapping the pressed status removes it,
 * which a segmented control cannot do.
 */
export function SegmentFrame({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <View
      accessibilityLabel={label}
      className="flex-row flex-wrap items-center justify-center gap-2"
    >
      {children}
    </View>
  );
}

/**
 * Everything personal under the hero (decisions 6 and 7): the stat strip
 * with the user's own cell between the community and size cells, then the
 * status control. Signed out the cell asks to sign in and `TrackingGate`
 * shows Sign in to track; while the state loads the cell and the buttons
 * are skeletons; a failed read drops the cell and shows the gate's error
 * with Retry, so nothing personal is ever guessed (AGENTS.md section 11).
 */
export function TrackingBlock<T>({
  signedIn,
  state,
  community,
  size,
  personal,
  controls,
  children,
}: {
  signedIn: boolean;
  state: UseQueryResult<T>;
  community: ReactNode;
  size: ReactNode;
  personal: (data: T) => PersonalCellView;
  controls: (data: T) => ReactNode;
  /** The score sheet and anything else that hangs off the block. */
  children?: ReactNode;
}) {
  const router = useRouter();
  const view: PersonalCellView | null = !signedIn
    ? { kind: "signed_out", onPress: () => router.push("/sign-in") }
    : state.isPending
      ? { kind: "loading" }
      : state.isError
        ? null
        : personal(state.data);

  return (
    <View className="gap-3">
      <StatStrip>
        {community}
        {view ? <PersonalCell view={view} /> : null}
        {size}
      </StatStrip>
      <View className="px-4">
        <TrackingGate signedIn={signedIn} state={state}>
          {controls}
        </TrackingGate>
      </View>
      {children}
    </View>
  );
}
