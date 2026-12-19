/**
 * What a field asks for, which sets its keyboard, AutoFill hint and whether
 * it hides its text (prompts/mobile-native-controls-part-3.md at v0.0.105, security).
 */
export type NativeFieldKind =
  | "email"
  | "username"
  | "current-password"
  | "new-password"
  | "confirm-word";

import type { SegmentOption } from "./segment-options";

/** One labelled text field of a native form. */
export type NativeTextField = {
  id: string;
  label: string;
  kind: NativeFieldKind;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  /** A standing rule, in the section footer. */
  hint?: string;
  /** What is wrong with this field, in the footer in the destructive colour. */
  error?: string | null;
  maxLength?: number;
  /** Return on the keyboard submits the form. */
  submits?: boolean;
};

/**
 * A choice drawn as the platform's segmented control in its own section,
 * always holding a value, with its hint in the footer (spec 0043, AC-1:
 * sign up's Profile visibility). The label is the name a screen reader
 * speaks; it is read only while the form is locked, like every field.
 */
export type NativeSegmentField = {
  id: string;
  label: string;
  kind: "segmented";
  options: readonly SegmentOption<string>[];
  value: string;
  onChange: (next: string) => void;
  hint?: string;
};

/** One field of a native form, typed or chosen. */
export type NativeFormField = NativeTextField | NativeSegmentField;

/** A plain button under the form: Forgot password, Create an account. */
export type NativeFormLink = { label: string; onPress: () => void };

/** The form's one prominent button, and the question it asks first. */
export type NativeFormSubmit = {
  label: string;
  onPress: () => void;
  busy: boolean;
  disabled?: boolean;
  destructive?: boolean;
  /** A destructive write asks once more in the system's dialog. */
  confirm?: { title: string; message: string; action: string };
};

/**
 * What a native form draws (prompts/mobile-native-controls-part-3.md at v0.0.105,
 * decisions 4 to 12): built by each auth or account screen, which keeps
 * every rule (the schema, the Supabase call, Back while saving). It carries
 * state and actions only.
 */
export type NativeFormModel = {
  intro?: {
    /** Left out under a header that already names the screen. */
    title?: string;
    description: string;
    tone?: "default" | "destructive";
  };
  /** Information the form must not hide: a session or link notice. */
  notices: string[];
  /** The form level refusal (`formAlert`), drawn first and announced. */
  alert: string | null;
  fields: NativeFormField[];
  /** Fields are read only while the form saves. */
  locked: boolean;
  /** A line after a success that keeps the form open (a reset email sent). */
  done?: string | null;
  submit: NativeFormSubmit | null;
  links: NativeFormLink[];
};

/**
 * Whether a field hides its text until Show password is on.
 * Governed by apps/mobile/AGENTS.md, Files.
 */
export function isPasswordField(field: NativeFormField): boolean {
  return field.kind === "current-password" || field.kind === "new-password";
}

/** Whether a field is typed into, rather than chosen. */
export function isTextField(field: NativeFormField): field is NativeTextField {
  return field.kind !== "segmented";
}
