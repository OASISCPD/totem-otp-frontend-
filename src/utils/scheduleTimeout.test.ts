import { afterEach, describe, expect, it, vi } from "vitest";
import { scheduleTimeout } from "./scheduleTimeout";

afterEach(() => vi.useRealTimers());

describe("owned timeout", () => {
  function setup() {
    vi.useFakeTimers();
    return {
      setTimeout: (callback: () => void, delay: number) => Number(setTimeout(callback, delay)),
      clearTimeout: (id: number) => clearTimeout(id),
    };
  }

  it("preserves the requested delay", () => {
    const host = setup();
    const callback = vi.fn();
    scheduleTimeout(callback, 120, host);
    vi.advanceTimersByTime(119);
    expect(callback).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it("cancels pending work without leaving a timer", () => {
    const host = setup();
    const callback = vi.fn();
    const cancel = scheduleTimeout(callback, 1900, host);
    cancel();
    cancel();
    vi.advanceTimersByTime(2000);
    expect(callback).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});
