import { tokenColor } from "@/ui/theme/token-vars";

/**
 * The Compose `Card` colours of every native grouped container on Android:
 * the flat `color-grouped` fill, the same grey as the iOS grouped lists and
 * `GroupedSurface`, kept in one place so the cards never drift into two greys
 * (packages/core/AGENTS.md, Design rules; prompts/mobile-grouped-surfaces.md,
 * assumption 8).
 */
export const GROUPED_CARD_COLORS = {
  containerColor: tokenColor("color-grouped"),
} as const;
