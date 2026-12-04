import { describe, expect, it } from "vitest";
import { initialSuccessState, successReducer } from "./success/successState";

describe("current print lifecycle", () => {
  it("starts preparing and waits for the first print request", () => {
    expect(initialSuccessState).toEqual({ isQrReady: false, timeLeft: 5, printPhase: "preparing" });
    const ready = successReducer(initialSuccessState, { type: "qrReady" });
    expect(ready.isQrReady).toBe(true);
    expect(ready.printPhase).toBe("preparing");
    expect(successReducer(ready, { type: "printRequested" }).printPhase).toBe("printing1");
    expect(initialSuccessState.isQrReady).toBe(false);
  });

  it("preserves the pause between the first and second tickets", () => {
    const first = successReducer(initialSuccessState, { type: "printRequested" });
    const between = successReducer(first, { type: "print1Completed" });
    expect(between.printPhase).toBe("between");
    const second = successReducer(between, { type: "print2Started" });
    expect(second.printPhase).toBe("printing2");
    expect(successReducer(second, { type: "printCompleted" }).printPhase).toBe("revealed");
  });

  it("ignores out-of-order requests for the first and second ticket", () => {
    expect(successReducer(initialSuccessState, { type: "print2Started" })).toBe(initialSuccessState);
    expect(successReducer(initialSuccessState, { type: "print1Completed" })).toBe(initialSuccessState);
    const second = { ...initialSuccessState, printPhase: "printing2" as const };
    expect(successReducer(second, { type: "printRequested" })).toBe(second);
    expect(successReducer(second, { type: "print1Completed" })).toBe(second);
  });

  it("supports single-ticket completion and ignores repeated completion", () => {
    const first = successReducer(initialSuccessState, { type: "printRequested" });
    const completed = successReducer(first, { type: "printCompleted" });
    expect(completed.printPhase).toBe("revealed");
    expect(successReducer(completed, { type: "printCompleted" })).toBe(completed);
  });

  it("retries through the existing preparation sequence", () => {
    const state = { ...initialSuccessState, isQrReady: true, printPhase: "printing2" as const };
    expect(successReducer(state, { type: "retryPrint" })).toEqual({ ...state, isQrReady: false, printPhase: "preparing" });
  });

  it("never decrements the closing countdown below zero", () => {
    const zero = successReducer({ ...initialSuccessState, timeLeft: 1 }, { type: "tick" });
    expect(zero.timeLeft).toBe(0);
    expect(successReducer(zero, { type: "tick" }).timeLeft).toBe(0);
  });
});
