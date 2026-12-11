/**
 * Runs a request with its busy flag up, and always drops the flag, whether
 * the request ends, refuses or throws: a form stuck on its spinner would be
 * a silent failure (AGENTS.md section 11). With `onError`, a throw becomes
 * its result, called before the flag drops, as a `catch` before a
 * `finally`; without it, the throw passes on once the flag is down.
 *
 * It lives outside the components because React Compiler cannot compile a
 * `try` with a `finally` inside one, and would skip the whole component
 * (apps/mobile/AGENTS.md, Rules). It sits in `lib/` so the auth forms,
 * Change password and the session's sign out share the one rule.
 */
export async function whileBusy<T>(
  setBusy: (busy: boolean) => void,
  work: () => Promise<T>,
  onError?: () => T,
): Promise<T> {
  setBusy(true);
  try {
    return await work();
  } catch (error) {
    if (!onError) throw error;
    return onError();
  } finally {
    setBusy(false);
  }
}
