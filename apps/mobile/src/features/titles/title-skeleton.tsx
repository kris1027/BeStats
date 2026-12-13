import { HeaderHeightContext } from "expo-router/react-navigation";
import { use } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { StatStrip } from "@/features/titles/stat-strip";
import { HERO_FADE, HERO_TEXT_FROM } from "@/features/titles/title-backdrop";
import { backdropHeight } from "@/features/titles/title-header";
import { heroArtworkHeight } from "@/lib/images";
import { SCORE_RING_SIZES } from "@/ui/score-ring";
import { Skeleton } from "@/ui/skeleton";

const RING = SCORE_RING_SIZES.strip.ring;

/**
 * A button's padding counted in characters of its label, so a short label's
 * pill keeps the button's padded width rather than shrinking to its text.
 */
const LABEL_PADDING_CHARS = 4;

/**
 * Fixed keys for a run of identical placeholders: they never reorder, so a
 * stable name per slot is all React needs.
 */
function slotKeys(name: string, count: number): string[] {
  return Array.from({ length: count }, (_, slot) => `${name}-${slot}`);
}

/** A stat strip cell's footprint: its ring over its label line. */
function CellSkeleton() {
  return (
    <View className="flex-1 items-center justify-center gap-1.5 px-1.5 py-3">
      <Skeleton inset shape="pill" style={{ width: RING, height: RING }} />
      <View className="h-4 justify-center">
        <Skeleton inset shape="line" style={{ width: 56, height: 12 }} />
      </View>
    </View>
  );
}

/**
 * A movie, show or game page's footprint while it loads, in the Immersive
 * shape (prompts/title-skeleton.md; prompts/media-detail-redesign.md,
 * decision 15): the hero's artwork faded into the page with the title, meta
 * and chip lines low in it, the stat strip, the status buttons, the section
 * bar and Overview's first lines. The loading screen keeps the solid stack
 * header, so the artwork runs from under it and ends where the loaded
 * artwork does (its height plus the header's), and the text sits in the
 * same area `TitleHero` uses, so nothing jumps when the detail arrives
 * (AGENTS.md section 3, loading states). `controls` is the page's status
 * buttons: a count of buttons that fill the row (two on a movie, one on a
 * show), or the labels of buttons that keep their own width (a game's three
 * statuses), whose pills share the row by label length so each lands near
 * its button.
 */
export function TitleSkeleton({
  controls,
}: {
  controls: number | readonly string[];
}) {
  const { width } = useWindowDimensions();
  const headerHeight = use(HeaderHeightContext) ?? 0;
  const artwork = heroArtworkHeight(width);
  const textArea = Math.round(
    backdropHeight(width, headerHeight) * (1 - HERO_TEXT_FROM),
  );

  return (
    <View testID="title-skeleton">
      <View testID="title-skeleton-artwork" style={{ height: artwork }}>
        <Skeleton shape="artwork" style={styles.fill} />
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundImage: HERO_FADE }]}
        />
      </View>
      <View
        className="justify-end gap-2.5 px-5 pb-4"
        style={{ marginTop: -textArea, minHeight: textArea }}
      >
        <Skeleton shape="line" style={{ width: "70%", height: 34 }} />
        <Skeleton shape="line" style={{ width: "45%", height: 15 }} />
        <View className="flex-row gap-1.5">
          <Skeleton shape="pill" style={{ width: 44 }} />
          <Skeleton shape="pill" style={{ width: 72 }} />
          <Skeleton shape="pill" style={{ width: 60 }} />
        </View>
      </View>
      <View className="gap-3">
        <StatStrip>
          <CellSkeleton />
          <CellSkeleton />
          <CellSkeleton />
        </StatStrip>
        <View testID="title-skeleton-controls" className="flex-row gap-2 px-4">
          {typeof controls === "number"
            ? slotKeys("control", controls).map((key) => (
                <Skeleton
                  key={key}
                  shape="pill"
                  style={{ flex: 1, height: 44 }}
                />
              ))
            : controls.map((label) => (
                <Skeleton
                  key={label}
                  shape="pill"
                  style={{
                    flexBasis: 0,
                    flexGrow: label.length + LABEL_PADDING_CHARS,
                    height: 44,
                  }}
                />
              ))}
        </View>
      </View>
      <View className="mt-6 h-12 flex-row items-center gap-6 border-b border-border px-4">
        {[64, 48, 40, 56].map((tab) => (
          <Skeleton key={tab} shape="line" style={{ width: tab, height: 14 }} />
        ))}
      </View>
      <View className="gap-3 px-4 pt-6">
        {["100%", "94%", "88%", "60%"].map((line) => (
          <Skeleton
            key={line}
            shape="line"
            style={{ width: line as `${number}%` }}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
});
