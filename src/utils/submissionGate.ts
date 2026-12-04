/** Keep duplicate prevention tied to the request, including handled failures. */
export function createSubmissionGate() {
  let pending = false;
  return {
    isPending: () => pending,
    async run(action: () => void | Promise<void>): Promise<void> {
      if (pending) return;
      pending = true;
      try {
        await action();
      } finally {
        pending = false;
      }
    },
  };
}
