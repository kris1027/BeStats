/**
 * A promise a test settles by hand, so it can look at a form while the
 * request is still out (the busy lock) and then finish it inside `act`.
 */
export function deferred<T = unknown>(): {
  promise: Promise<T>;
  settle: (value: T) => void;
} {
  let settle: (value: T) => void = () => {};
  const promise = new Promise<T>((resolve) => {
    settle = resolve;
  });
  return { promise, settle };
}
