import type { ReactNode } from "react";

/** What every button in the app takes (`native/platform-button.tsx`). */
export type PlatformButtonProps = {
  label: string;
  onPress: () => void;
  /** The screen reader name when it differs from the visible label. */
  accessibilityLabel?: string;
  /** What a tap does, when the label names a state instead of an action. */
  hint?: string;
  /**
   * `link` opens a page in the browser: borderless, in the link colour, with
   * the outward arrow and the link trait.
   */
  variant?: "primary" | "glass" | "destructive" | "link";
  /** A toggle that is on: drawn as the committed control. */
  pressed?: boolean;
  disabled?: boolean;
  busy?: boolean;
  /** A decorative icon beside the label, before it unless `iconAfter`. */
  icon?: ReactNode;
  iconAfter?: boolean;
  /**
   * The personal score's trigger, tinted the personal cyan, so the user's
   * own score never looks like a plain control or a community rating
   * (AGENTS.md section 9).
   */
  score?: boolean;
  /**
   * Stretch to share the row's width with its siblings, so a lone toggle or
   * a pair reads as one full width control, as the game's three statuses do.
   */
  fill?: boolean;
};
