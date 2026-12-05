/** One segment of a native segmented control: its value and its words. */
export type SegmentOption<T extends string> = { value: T; label: string };

/**
 * What both platforms' segmented controls take
 * (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decisions 5 and 6).
 * `size` is iOS only: the media switch is `extraLarge` (about 47pt);
 * Library's page segments stay at the default `regular` (about 31pt) so the
 * two levels read apart, the one written exception to the 44pt rule
 * (AGENTS.md section 3; owner's choice, 2026-11-29). Android's Material
 * buttons have one size, at least 48dp.
 */
export type SegmentsProps<T extends string> = {
  label: string;
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
  size?: "regular" | "large" | "extraLarge";
};
