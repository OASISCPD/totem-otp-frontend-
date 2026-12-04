/** Invalidates UI continuations; it does not cancel or retry backend mutations. */
export function createSessionEpoch() {
  let epoch = 0;
  return {
    invalidate() { epoch += 1; },
    capture() {
      const captured = epoch;
      return () => captured === epoch;
    },
  };
}
