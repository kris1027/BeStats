import { DETAIL_PAGE_COPY } from "@bestats/core/tracking/messages";
import type { UseQueryResult } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";
import { ScoreSheet } from "@/features/titles/native/score-sheet";
import {
  PersonalCell,
  type PersonalCellView,
  StatStrip,
} from "@/features/titles/stat-strip";
import { TrackingGate } from "@/features/titles/tracking-gate";
import { Text } from "@/ui/text";

/**
 * What a movie, show or game page hands its tracking block: the session, the
 * private title state, and the strip's two catalog cells the page builds. One
 * type, since the four always travel together from the screen to the block
 * (prompts/media-detail-redesign.md, decision 6).
 */
export type TitleTrackingProps<T> = {
  signedIn: boolean;
  state: UseQueryResult<T>;
  community: ReactNode;
  size: ReactNode;
};

/**
 * The status buttons' row (prompts/media-detail-redesign.md, decision 7):
 * the platform's own buttons, one pressed, in one labelled row straight on
 * the page, with no panel behind them (the owner's call, 2026-12-13, recorded
 * in the plan's amendment). Not the native segmented picker, since tapping
 * the pressed status removes it, which a segmented control cannot do
 * (AGENTS.md section 3, native controls).
 */
export function StatusButtons({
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
 * The release gate's note under the status buttons, the one place the page
 * says why a movie or game can't be marked yet, so a disabled button never
 * goes unexplained (AGENTS.md section 3; section 7, release gates).
 */
export function ReleaseNote({ note }: { note: string | null }) {
  if (note === null) return null;
  return (
    <Text className="text-center text-sm text-text-secondary">{note}</Text>
  );
}

/**
 * The personal cell for a title the rules won't let the user score yet: why
 * it is held back, either the step still missing (watch, play) or the
 * release gate (AGENTS.md section 7: a score needs a mark, and nothing is
 * marked before release).
 */
export function lockedCell(
  released: boolean,
  missingStep: string,
): PersonalCellView {
  return {
    kind: "locked",
    reason: released ? missingStep : DETAIL_PAGE_COPY.notReleased,
  };
}

/**
 * The native score sheet bound to a title's own rating write, shared by the
 * movie and game blocks: a pick or a clear closes the sheet before the write
 * goes, so the toast that follows is never hidden behind it. `note` is the
 * release gate's reason, which the sheet shows in place of the scale (the
 * server checks the gate again, AGENTS.md section 11).
 */
export function TitleScoreSheet({
  visible,
  title,
  rating,
  note,
  onClose,
  onRate,
}: {
  visible: boolean;
  title: string;
  rating: number | null;
  note: string | null;
  onClose: () => void;
  onRate: (value: number | null) => void;
}) {
  return (
    <ScoreSheet
      visible={visible}
      title={title}
      rating={rating}
      unavailableNote={note}
      onClose={onClose}
      onPick={(value) => {
        onClose();
        onRate(value);
      }}
      onClear={() => {
        onClose();
        onRate(null);
      }}
    />
  );
}

/**
 * Everything personal under the hero (decisions 6 and 7): the stat strip
 * with the user's own cell between the community and size cells, then the
 * status buttons. Signed out the cell asks to sign in and `TrackingGate`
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
}: TitleTrackingProps<T> & {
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
