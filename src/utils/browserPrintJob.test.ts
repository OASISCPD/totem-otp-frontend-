import { afterEach, describe, expect, it, vi } from "vitest";
import { startBrowserPrintJob } from "./browserPrintJob";

afterEach(() => vi.useRealTimers());
describe("browser print evidence", () => {
  function setup(printError = false) {
    vi.useFakeTimers();
    let afterPrint = () => {};
    const complete = vi.fn(), error = vi.fn();
    const host = {
      print: vi.fn(() => { if (printError) throw new Error("printer unavailable"); }),
      addEventListener: (_: "afterprint", listener: () => void) => { afterPrint = listener; },
      removeEventListener: vi.fn(),
      setTimeout: (cb: () => void, ms: number) => Number(setTimeout(cb, ms)),
      clearTimeout: (id: number) => clearTimeout(id),
    };
    const stop = startBrowserPrintJob({ host, minDurationMs: 100, fallbackMs: 200, onComplete: complete, onError: error });
    return { host, complete, error, stop, afterPrint: () => afterPrint() };
  }
  it("reports missing browser evidence without a second print", () => {
    const job = setup(); vi.advanceTimersByTime(1000);
    expect(job.complete).toHaveBeenCalledExactlyOnceWith("unconfirmed");
    expect(job.host.print).toHaveBeenCalledTimes(1);
  });
  it("reports dialog closure only, even with repeated events", () => {
    const job = setup(); job.afterPrint(); job.afterPrint(); vi.advanceTimersByTime(1000);
    expect(job.complete).toHaveBeenCalledExactlyOnceWith("dialog-closed");
    expect(job.host.print).toHaveBeenCalledTimes(1);
  });
  it("preserves errors and cancels completion", () => {
    const job = setup(true); vi.advanceTimersByTime(1000);
    expect(job.error).toHaveBeenCalledTimes(1); expect(job.complete).not.toHaveBeenCalled();
  });
  it("cancels pending lifecycle callbacks on cleanup", () => {
    const job = setup(); job.stop(); job.afterPrint(); vi.advanceTimersByTime(1000);
    expect(job.complete).not.toHaveBeenCalled();
  });
});
