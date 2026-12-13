import { formatVoteCountCompact } from "@bestats/core/format";
import { DETAIL_PAGE_COPY } from "@bestats/core/tracking/messages";
import { Children, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { formatCommunityRating } from "@/lib/community-rating";
import { GroupedSurface } from "@/ui/grouped-surface";
import { SCORE_RING_SIZES, ScoreRing } from "@/ui/score-ring";
import { Skeleton } from "@/ui/skeleton";
import { Text } from "@/ui/text";
import { PILL_FONT_SCALE_CAP } from "@/ui/theme/pill";

const RING = SCORE_RING_SIZES.strip.ring;

/**
 * A cell's label shares the strip's fixed height, so it stops growing where a
 * pill's label does (apps/mobile/AGENTS.md, Styling).
 */
function CellLabel({ children }: { children: string }) {
  return (
    <Text
      maxFontSizeMultiplier={PILL_FONT_SCALE_CAP}
      numberOfLines={1}
      className="text-xs text-text-secondary"
    >
      {children}
    </Text>
  );
}

const CELL = "flex-1 items-center justify-center gap-1.5 px-1.5 py-3";

/**
 * The ring's place when there is no rating to draw: no ring at all, since
 * absent is not zero and the dashed outline is only the "Rate it"
 * invitation (prompts/score-ring-everywhere.md, decision 6), so the cell
 * keeps its height while its label says why.
 */
function NoRating() {
  return (
    <View
      style={{ width: RING, height: RING }}
      className="items-center justify-center"
    >
      <Text className="text-[22px] text-text-secondary">–</Text>
    </View>
  );
}

/**
 * The community cell: the catalog's rating as a ring on the red to green
 * scale (prompts/community-rating-scale.md) with its vote count, named by
 * source for screen readers. No rating reads "No votes" with no ring, never
 * a zero ring, so it can never pass for a score (AGENTS.md section 9).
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
  if (value === null) {
    return (
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${source} rating: ${DETAIL_PAGE_COPY.noVotes}`}
        className={CELL}
      >
        <NoRating />
        <CellLabel>{`${source} · ${DETAIL_PAGE_COPY.noVotes}`}</CellLabel>
      </View>
    );
  }
  const label = votes
    ? formatVoteCountCompact(votes)
    : DETAIL_PAGE_COPY.noVotes;
  const text = formatCommunityRating(value);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${source} rating ${text} out of 10, ${label}`}
      className={CELL}
    >
      <ScoreRing value={value} tone="community" text={text} />
      <CellLabel>{`${source} · ${label}`}</CellLabel>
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

/** How a settled personal cell draws, speaks and acts. */
type CellLook = {
  /** The cyan score, or null for the dashed "+" invitation. */
  score: number | null;
  /** Set for a read only cell: its text, or no ring at all when null. */
  readOnly?: { text: string | null };
  label: string;
  spoken: string;
  onPress?: () => void;
  disabled?: boolean;
};

/**
 * Each personal view in one table, so the "no score yet" rule (the dashed
 * invitation, or no ring on a read only value) is decided once rather than
 * per label, text and spoken name (AGENTS.md section 9).
 */
function personalLook(
  view: Exclude<PersonalCellView, { kind: "loading" }>,
): CellLook {
  switch (view.kind) {
    case "calculated":
      return view.value === null
        ? {
            score: null,
            readOnly: { text: null },
            label: DETAIL_PAGE_COPY.notRated,
            spoken: `${DETAIL_PAGE_COPY.showRating}: ${view.text}`,
          }
        : {
            score: view.value,
            readOnly: { text: view.text },
            label: DETAIL_PAGE_COPY.yourRating,
            spoken: `${DETAIL_PAGE_COPY.showRating}: ${view.text}`,
          };
    case "locked":
      return {
        score: null,
        label: view.reason,
        spoken: `${DETAIL_PAGE_COPY.rateIt}: ${view.reason}`,
        disabled: true,
      };
    case "signed_out":
      return {
        score: null,
        label: DETAIL_PAGE_COPY.signInToRate,
        spoken: DETAIL_PAGE_COPY.signInToRate,
        onPress: view.onPress,
      };
    case "score":
      return view.value === null
        ? {
            score: null,
            label: DETAIL_PAGE_COPY.rateIt,
            spoken: `${DETAIL_PAGE_COPY.rateIt}: ${view.name}`,
            onPress: view.onPress,
          }
        : {
            score: view.value,
            label: DETAIL_PAGE_COPY.yourRating,
            spoken: `Your score for ${view.name}: ${view.value} out of 10. Change it`,
            onPress: view.onPress,
          };
  }
}

/**
 * The user's own cell (decision 6): a 44pt control when it opens the score
 * sheet or sign in, a still image when it only shows a value, and a
 * disabled control that says why when the rules hold the score back, so a
 * screen reader always hears the reason (AGENTS.md section 3).
 */
export function PersonalCell({ view }: { view: PersonalCellView }) {
  if (view.kind === "loading") {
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
  }
  const look = personalLook(view);
  const ring = look.readOnly ? (
    look.readOnly.text === null ? (
      <NoRating />
    ) : (
      <ScoreRing value={look.score} tone="personal" text={look.readOnly.text} />
    )
  ) : (
    <ScoreRing
      value={look.score}
      tone="personal"
      text={look.score === null ? "+" : String(look.score)}
    />
  );
  if (look.readOnly) {
    return (
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={look.spoken}
        className={CELL}
      >
        {ring}
        <CellLabel>{look.label}</CellLabel>
      </View>
    );
  }
  return (
    <Pressable
      disabled={look.disabled}
      accessibilityRole="button"
      accessibilityState={look.disabled ? { disabled: true } : undefined}
      accessibilityLabel={look.spoken}
      onPress={look.onPress}
      className={look.disabled ? `${CELL} opacity-60` : CELL}
    >
      {ring}
      <CellLabel>{look.label}</CellLabel>
    </Pressable>
  );
}

/**
 * The size cell: runtime, aired episodes or platforms (decision 6). It takes
 * its words from the caller, which knows which real value it has, and the
 * caller drops the cell when that value is missing, so the strip never shows
 * a placeholder number (AGENTS.md section 3, real metadata only).
 */
export function SizeCell({ value, label }: { value: string; label: string }) {
  return (
    <View accessible accessibilityLabel={`${value} ${label}`} className={CELL}>
      <Text
        maxFontSizeMultiplier={PILL_FONT_SCALE_CAP}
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
