/** One segment of a native segmented control: its value and its words. */
export type SegmentOption<T extends string> = { value: T; label: string };

/**
 * What both platforms' segmented controls take
 * (prompts/mobile-native-segmented-switch.md, part 2, decisions 5 and 6).
 * `size` is iOS only: the media switch is `extraLarge`, Library's page
 * segments `large` (48pt; the default 31pt is under the 44pt rule, AGENTS.md
 * section 3), so the two levels still read apart; Android's Material
 * buttons have one size.
 */
export type SegmentsProps<T extends string> = {
  label: string;
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
  size?: "regular" | "large" | "extraLarge";
};
