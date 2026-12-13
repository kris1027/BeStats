import { formatVoteCountCompact } from "@bestats/core/format";
import { DETAIL_PAGE_COPY } from "@bestats/core/tracking/messages";
import { Children, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { formatCommunityRating } from "@/lib/community-rating";
import { GroupedSurface } from "@/ui/grouped-surface";
import { SCORE_RING_SIZES, ScoreRing } from "@/ui/score-ring";
import { Skeleton } from "@/ui/skeleton";
import { Text } from "@/ui/text";

const RING = SCORE_RING_SIZES.strip.ring;
/** The cells' labels share the strip's fixed height, so they cap like pills. */
const LABEL_FONT_SCALE_CAP = 1.4;

function CellLabel({ children }: { children: string }) {
  return (
    <Text
      maxFontSizeMultiplier={LABEL_FONT_SCALE_CAP}
      numberOfLines={1}
      className="text-xs text-text-secondary"
    >
      {children}
    </Text>
  );
}

const CELL = "flex-1 items-center justify-center gap-1.5 px-1.5 py-3";

/**
 * The community cell: the catalog's rating as a ring on the red to green
 * scale (prompts/community-rating-scale.md) with its vote
 * count, named by source for screen readers. No rating reads as no votes,
 * never a zero ring (AGENTS.md section 9).
 */
export function CommunityCell({
  source,
  value,
  votes,
}: {
  source: "TMDB" | "IGDB";
  value: number | null;
  votes: number | null;
}) {
  const label = votes
    ? formatVoteCountCompact(votes)
    : DETAIL_PAGE_COPY.noVotes;
  const text = value === null ? "–" : formatCommunityRating(value);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={
        value === null
          ? `${source} rating: ${DETAIL_PAGE_COPY.noVotes}`
          : `${source} rating ${text} out of 10, ${label}`
      }
      className={CELL}
    >
      <ScoreRing value={value} tone="community" text={text} />
      <CellLabel>{value === null ? source : `${source} · ${label}`}</CellLabel>
    </View>
  );
}

/** What the user's own cell shows (decision 6). */
export type PersonalCellView =
  /** A score the user can set: a cyan ring, or the dashed "Rate it". */
  | { kind: "score"; value: number | null; name: string; onPress: () => void }
  /** The show's calculated rating: read only, one decimal or "Not rated". */
  | { kind: "calculated"; value: number | null; text: string }
  /** Signed out: the cell asks to sign in. */
  | { kind: "signed_out"; onPress: () => void }
  /** Not scorable yet, with the reason it shows and speaks. */
  | { kind: "locked"; reason: string }
  | { kind: "loading" };

/**
 * The user's own cell (decision 6): a 44pt control when it opens the score
 * sheet or sign in, a still image when it only shows a value, and a
 * disabled control that says why when the rules hold the score back.
 */
export function PersonalCell({ view }: { view: PersonalCellView }) {
  switch (view.kind) {
    case "loading":
      return (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Loading your rating"
          className={CELL}
        >
          <Skeleton inset shape="pill" style={{ width: RING, height: RING }} />
          <Skeleton inset shape="line" style={{ width: 64, height: 12 }} />
        </View>
      );
    case "calculated":
      return (
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={`${DETAIL_PAGE_COPY.showRating}: ${view.text}`}
          className={CELL}
        >
          <ScoreRing
            value={view.value}
            tone="personal"
            text={view.value === null ? "–" : view.text}
          />
          <CellLabel>
            {view.value === null
              ? DETAIL_PAGE_COPY.notRated
              : DETAIL_PAGE_COPY.yourRating}
          </CellLabel>
        </View>
      );
    case "locked":
      return (
        <Pressable
          disabled
          accessibilityRole="button"
          accessibilityState={{ disabled: true }}
          accessibilityLabel={`${DETAIL_PAGE_COPY.rateIt}: ${view.reason}`}
          className={`${CELL} opacity-60`}
        >
          <ScoreRing value={null} tone="personal" text="+" />
          <CellLabel>{view.reason}</CellLabel>
        </Pressable>
      );
    case "signed_out":
      return (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={DETAIL_PAGE_COPY.signInToRate}
          onPress={view.onPress}
          className={CELL}
        >
          <ScoreRing value={null} tone="personal" text="+" />
          <CellLabel>{DETAIL_PAGE_COPY.signInToRate}</CellLabel>
        </Pressable>
      );
    case "score":
      return (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            view.value === null
              ? `${DETAIL_PAGE_COPY.rateIt}: ${view.name}`
              : `Your score for ${view.name}: ${view.value} out of 10. Change it`
          }
          onPress={view.onPress}
          className={CELL}
        >
          <ScoreRing
            value={view.value}
            tone="personal"
            text={view.value === null ? "+" : String(view.value)}
          />
          <CellLabel>
            {view.value === null
              ? DETAIL_PAGE_COPY.rateIt
              : DETAIL_PAGE_COPY.yourRating}
          </CellLabel>
        </Pressable>
      );
  }
}

/** The size cell: runtime, aired episodes or platforms. */
export function SizeCell({ value, label }: { value: string; label: string }) {
  return (
    <View accessible accessibilityLabel={`${value} ${label}`} className={CELL}>
      <Text
        maxFontSizeMultiplier={LABEL_FONT_SCALE_CAP}
        className="text-xl font-bold text-foreground"
      >
        {value}
      </Text>
      <CellLabel>{label}</CellLabel>
    </View>
  );
}

/**
 * The stat strip under the hero (decision 6): community, yours and the
 * size, each cell only when it has something real to show, as one flat
 * panel with hairlines between the cells (packages/core/AGENTS.md, content
 * panels are flat).
 */
export function StatStrip({ children }: { children: ReactNode }) {
  const cells = Children.toArray(children).filter(Boolean);
  return (
    <GroupedSurface className="mx-4 flex-row">
      {cells.map((cell, index) => (
        <View
          // biome-ignore lint/suspicious/noArrayIndexKey: the cells keep their order
          key={index}
          className={
            index === 0
              ? "flex-1 flex-row"
              : "flex-1 flex-row border-l border-border"
          }
        >
          {cell}
        </View>
      ))}
    </GroupedSurface>
  );
}
