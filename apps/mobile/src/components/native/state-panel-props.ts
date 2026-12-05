/** Which kind of state a panel shows: its symbol, as the web's `StatePanel`. */
export type StatePanelTone = "empty" | "error" | "signed-out";

/**
 * What the native state panel draws, worked out by `StatePanel` in
 * `components/centered-state.tsx`, which keeps every rule: the tone, the way
 * out (an error is never a dead end) and the alert role
 * (prompts/mobile-native-state-panel.md at v0.0.105, decision 1).
 */
export type StatePanelViewProps = {
  tone: StatePanelTone;
  title: string;
  description?: string;
  action?: { label: string; onPress: () => void };
};
