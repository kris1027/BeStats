/**
 * Runs a form's request with its busy flag up, and always drops the flag,
 * whether the request ends, refuses or throws: a form stuck on its spinner
 * would be a silent failure (AGENTS.md section 11). A throw becomes
 * `onError`, called before the flag drops, as a `catch` before a `finally`.
 *
 * It lives outside the screens because React Compiler cannot compile a
 * `try` with a `finally` inside a component, and would skip the whole
 * screen (prompts/react-compiler-expo-image.md, decision 2).
 */
export async function whileBusy<T>(
  setBusy: (busy: boolean) => void,
  work: () => Promise<T>,
  onError: () => T,
): Promise<T> {
  setBusy(true);
  try {
    return await work();
  } catch {
    return onError();
  } finally {
    setBusy(false);
  }
}
