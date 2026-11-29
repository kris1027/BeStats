/** The 1 to 10 personal score (AGENTS.md section 9). */
export const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

/** What the score sheet takes on both platforms. */
export type ScoreSheetProps = {
  visible: boolean;
  /** What is scored, for the screen reader names ("The Matrix"). */
  title: string;
  rating: number | null;
  onPick: (value: number) => void;
  onClear: () => void;
  onClose: () => void;
  /**
   * Before release (or air), the line the web's picker shows; scoring is off
   * and only Clear works, so a stored score stays removable
   * (`lib/tracking/AGENTS.md`, release gate).
   */
  unavailableNote?: string | null;
};

/** Each score button's screen reader name, so it never reads as TMDB's. */
export function scoreLabel(title: string, value: number): string {
  return `Score ${title} ${value}`;
}
