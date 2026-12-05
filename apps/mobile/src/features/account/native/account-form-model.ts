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
      name: string;
      email: string | null;
      onSignOut: () => void;
      /** An unclaimed username asks first. */
      usernameFirst: boolean;
      username: UsernameSection;
      rows: GroupedRow[];
    };
