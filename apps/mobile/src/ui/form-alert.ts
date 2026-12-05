import type { AuthActionState } from "@bestats/core/auth/action-state";
import { useEffect } from "react";
import { AccessibilityInfo } from "react-native";

/**
 * The form level message to show above a form's fields, or `null`: the
 * state's message, unless a field already says those exact words under
 * itself (a taken username, a wrong current password), so a phone screen
 * never repeats one refusal twice. Zod's summary ("Check the highlighted
 * fields") differs from every field's words, so it still shows, as on the web
 * (AGENTS.md section 11: a failed write shows visibly, once).
 */
export function formAlert(state: AuthActionState): string | null {
  if (state.status !== "error" || !state.message) return null;
  const fieldWords = Object.values(state.fieldErrors ?? {});
  return fieldWords.includes(state.message) ? null : state.message;
}

/**
 * Says a form's refusal aloud when it appears. A native form has no alert
 * role, so VoiceOver and TalkBack hear the form level message, or the first
 * field's error when there is none, the moment it shows (AGENTS.md section
 * 11: a failed write is never silent; prompts/mobile-native-controls-part-3.md at v0.0.105,
 * decision 8).
 */
export function useAnnounceRefusal(message: string | null): void {
  useEffect(() => {
    if (message) AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
}

/**
 * The words to announce for a refused auth state: the alert or a field's.
 * Governed by AGENTS.md section 11, a failed write shows visibly.
 */
export function refusalWords(state: AuthActionState): string | null {
  if (state.status !== "error") return null;
  return (
    formAlert(state) ?? Object.values(state.fieldErrors ?? {}).at(0) ?? null
  );
}
