import type { V1Visibility } from "@bestats/core/api/v1/profile";

import type { ProfileCardModel } from "@/features/account/profile-card";
import type { GroupedRow } from "./grouped-rows-props";

/** The username section's state, worked out by the Account screen. */
export type UsernameSection = {
  description: string;
  /** The taken notice after sign up lost the name. */
  notice: string | null;
  /** The saved name, which fills the field when it loads or changes. */
  initial: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  maxLength: number;
  hint: string;
  error: string | null;
  /** The saved or unchanged line, shown only after the server answers. */
  info: string | null;
  locked: boolean;
  saving: boolean;
  saveLabel: string;
};

/**
 * The Profile visibility section's state (spec 0043, AC-7, AC-8), worked out
 * by the Account screen. The forms draw the segmented control once `value`
 * is set, and the two equal buttons while it is null; their words come from
 * core's `VISIBILITY_COPY`.
 */
export type VisibilitySection = {
  /**
   * The server's confirmed value, or null while not chosen yet. The control
   * always shows this one, even while a change saves (spec 0043, AC-8).
   */
  value: V1Visibility | null;
  /**
   * The value being saved, or null. It only disables the control and names
   * the busy button; it is never drawn as the selection.
   */
  pending: V1Visibility | null;
  onChoose: (next: V1Visibility) => void;
  /** A failed save, shown under the footer's explanation, never instead of it. */
  error: string | null;
  /** Sign up's failed save, drawn above the section while not chosen. */
  notice: string | null;
};

/**
 * What the native Account screen draws (prompts/mobile-native-segmented-switch.md at v0.0.105,
 * part 2, decision 11), built in `features/account/account-screen.tsx`, which keeps
 * every rule: the session, the profile read, the username save. It carries
 * state and actions only; the forms import their words from core and
 * `native-copy.ts`.
 */
export type AccountFormModel =
  | {
      kind: "signed-out";
      onSignIn: () => void;
      onCreate: () => void;
      rows: GroupedRow[];
    }
  | {
      kind: "signed-in";
      /** The profile as others see it, or null with no username yet. */
      card: ProfileCardModel | null;
      /** Follow requests, Followers and Following; none with no username yet. */
      people: GroupedRow[];
      /** Who is signed in, shown only while there is no card. */
      email: string;
      onSignOut: () => void;
      /** An unclaimed username asks first. */
      usernameFirst: boolean;
      username: UsernameSection;
      /** Null with no username: there is no profile to show yet. */
      visibility: VisibilitySection | null;
      rows: GroupedRow[];
    };
