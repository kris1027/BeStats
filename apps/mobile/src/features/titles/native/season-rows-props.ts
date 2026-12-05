import type { ReactElement } from "react";

/** One season of a show, ready to draw (`native/season-rows.tsx`). */
export type SeasonRowItem = {
  key: number;
  name: string;
  /** Air year and episode count, when TMDB has them. */
  meta: string | null;
  /** Your season rating, rounded for display, or null when unrated. */
  rating: string | null;
  /** The whole row read as one sentence. */
  spokenLabel: string;
  /** The poster or its "S1" plate, drawn by React Native. */
  poster: ReactElement;
  onPress: () => void;
};
