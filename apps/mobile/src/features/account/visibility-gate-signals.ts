import { useSyncExternalStore } from "react";

/**
 * The in memory signals the one time visibility sheet's gate reads beside the
 * profile (spec 0043, AC-2, AC-3, AC-5): whether sign up is running, and which
 * signed in users the sheet must not open for again in this app session
 * (already shown, or sign up's save just failed and Account shows its
 * notice). Kept in memory on purpose: a new launch asks again unless the
 * dismissal reached the server. Keyed by user ID and cleared on sign out, so
 * a second account on the same phone is asked on its own.
 */
type Signals = {
  launchDone: boolean;
  signUpRunning: boolean;
  held: ReadonlySet<string>;
  /** The open sheet was closed by a confirmed choice, not dismissed. */
  sheetSettled: boolean;
};

let signals: Signals = {
  launchDone: false,
  signUpRunning: false,
  held: new Set(),
  sheetSettled: false,
};
const listeners = new Set<() => void>();

function update(next: Signals) {
  signals = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The launch animation has left; it plays once per cold start (AC-3). */
export function markLaunchDone(): void {
  if (!signals.launchDone) update({ ...signals, launchDone: true });
}

/** Sign up marks itself running, so the gate never opens over it (AC-2). */
export function setSignUpRunning(running: boolean): void {
  if (signals.signUpRunning !== running)
    update({ ...signals, signUpRunning: running });
}

/** Keeps the sheet shut for this user for the rest of the app session. */
export function holdVisibilitySheet(userId: string): void {
  if (signals.held.has(userId)) return;
  update({ ...signals, held: new Set([...signals.held, userId]) });
}

/**
 * Marks the open sheet settled by a confirmed choice, so its closing is not
 * read as Not now (AC-5); the gate resets it each time it opens the sheet.
 */
export function setSheetSettled(settled: boolean): void {
  if (signals.sheetSettled !== settled)
    update({ ...signals, sheetSettled: settled });
}

/** Forgets every hold, on sign out (AC-5). */
export function clearVisibilitySheetHolds(): void {
  if (signals.held.size > 0) update({ ...signals, held: new Set() });
}

/** The current signals, followed live. */
export function useVisibilityGateSignals(): Signals {
  return useSyncExternalStore(subscribe, () => signals);
}
