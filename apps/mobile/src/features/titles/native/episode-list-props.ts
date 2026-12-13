import type { ReactElement } from "react";

/**
 * What a signed in user can do with one episode, every write already bound
 * by the season screen (`useSeasonTracking`), so the list only draws.
 */
export type EpisodeActions = {
  watched: boolean;
  /** Core's `episodeRowView`: an upcoming episode with nothing stored can't. */
  canMark: boolean;
  /** Your score as the app prints it, "Not rated" when there is none. */
  score: string;
  /** Your score at full precision, which fills the ring; null when unrated. */
  rating: number | null;
  rated: boolean;
  /** "Mark Pilot watched" or "Mark Pilot unwatched", for screen readers. */
  toggleLabel: string;
  /** "Your score for Pilot: 8". */
  scoreLabel: string;
  onToggleWatched: () => void;
  onRate: () => void;
  onClearRating: () => void;
};

/** One episode row of the season list. */
export type EpisodeListRow = {
  id: number;
  /** "1. Pilot", or the number alone for an unnamed episode. */
  title: string;
  /** The UTC air date (or "Air date not announced"), runtime and TMDB's rating. */
  meta: string;
  overview: string | null;
  /** "Airs Mar 3, 2027" in place of the controls for a future episode. */
  upcomingNote: string | null;
  /** The still as a 16:9 thumbnail, or the film tile, drawn by React Native. */
  thumb: ReactElement;
  /** Null while signed out or before the user's marks have loaded. */
  actions: EpisodeActions | null;
};

/** The season screen's native list on iOS (`native/episode-list.tsx`). */
export type EpisodeListProps = {
  /** The season header, its overview and Mark season watched. */
  header: ReactElement;
  rows: readonly EpisodeListRow[];
  /** Shown in place of the rows: the no episodes panel. */
  empty: ReactElement;
  onRefresh: () => Promise<void>;
};
