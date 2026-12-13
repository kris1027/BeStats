import type { ReactElement } from "react";

/** One season of a show, ready to draw (`native/season-rows.tsx`). */
export type SeasonRowItem = {
  key: number;
  name: string;
  /** Air year and episode count, when TMDB has them. */
  meta: string | null;
  /**
   * The user's progress through the season (prompts/media-detail-redesign.md,
   * decision 12): `count` as "13/13", or "2 watched" for the specials, and
   * `share` from 0 to 1 for the bar, null for the specials, which have none.
   * Null with no count to show (signed out, nothing aired, an older server).
   */
  progress: { count: string; share: number | null } | null;
  /**
   * Your season rating: `value` at full precision fills the ring, `text` is
   * it rounded for display (AGENTS.md section 9). Null when unrated.
   */
  rating: { value: number; text: string } | null;
  /** The whole row read as one sentence. */
  spokenLabel: string;
  /** The poster or its "S1" plate, drawn by React Native. */
  poster: ReactElement;
  onPress: () => void;
};
