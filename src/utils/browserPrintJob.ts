export type BrowserPrintOutcome = "dialog-closed" | "unconfirmed";

interface PrintHost {
  print: () => void;
  addEventListener: (type: "afterprint", listener: () => void) => void;
  removeEventListener: (type: "afterprint", listener: () => void) => void;
  setTimeout: (callback: () => void, delay: number) => number;
  clearTimeout: (id: number) => void;
}

/** Browser events describe the dialog lifecycle, never physical paper delivery. */
export function startBrowserPrintJob({ host = window, now = Date.now, minDurationMs, fallbackMs, onComplete, onError }: {
  host?: PrintHost;
  now?: () => number;
  minDurationMs: number;
  fallbackMs: number;
  onComplete: (outcome: BrowserPrintOutcome) => void;
  onError: (error: unknown) => void;
}): () => void {
  const startedAt = now();
  let timer: number | undefined;
  let stopped = false;
  let dialogClosed = false;

  const cleanup = () => {
    stopped = true;
    if (timer !== undefined) host.clearTimeout(timer);
    host.removeEventListener("afterprint", afterPrint);
  };
  const schedule = (outcome: BrowserPrintOutcome, delay: number) => {
    if (timer !== undefined) host.clearTimeout(timer);
    timer = host.setTimeout(() => {
      if (stopped) return;
      cleanup();
      onComplete(outcome);
    }, delay);
  };
  const afterPrint = () => {
    if (stopped || dialogClosed) return;
    dialogClosed = true;
    schedule("dialog-closed", Math.max(0, minDurationMs - (now() - startedAt)));
  };

  host.addEventListener("afterprint", afterPrint);
  try {
    host.print();
    if (!dialogClosed && !stopped) {
      schedule("unconfirmed", Math.max(fallbackMs, minDurationMs - (now() - startedAt)));
    }
  } catch (error) {
    cleanup();
    onError(error);
  }
  return cleanup;
}
