import { describe, expect, it, vi } from "vitest";
import { createSubmissionGate } from "./submissionGate";

describe("confirmation submission gate", () => {
  it("blocks repeated taps until the request actually settles", async () => {
    const gate = createSubmissionGate();
    let finish!: () => void;
    const request = vi.fn(() => new Promise<void>((resolve) => { finish = resolve; }));
    const pending = gate.run(request);
    expect(gate.isPending()).toBe(true);
    await gate.run(request);
    expect(request).toHaveBeenCalledTimes(1);
    finish();
    await pending;
    expect(gate.isPending()).toBe(false);
  });

  it("allows retry after a rejected request", async () => {
    const gate = createSubmissionGate();
    await expect(gate.run(() => Promise.reject(new Error("offline")))).rejects.toThrow("offline");
    expect(gate.isPending()).toBe(false);
    const retry = vi.fn(async () => undefined);
    await gate.run(retry);
    expect(retry).toHaveBeenCalledOnce();
  });

  it("also unlocks when an action throws synchronously or returns after a handled error", async () => {
    const gate = createSubmissionGate();
    await expect(gate.run(() => { throw new Error("invalid"); })).rejects.toThrow("invalid");
    await gate.run(async () => undefined);
    expect(gate.isPending()).toBe(false);
  });
});
