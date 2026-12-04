import { describe, expect, it } from "vitest";
import { createSessionEpoch } from "./sessionEpoch";

describe("session epochs", () => {
  it("discards a delayed success and finally from a cleared session", async () => {
    const session = createSessionEpoch();
    const old = session.capture();
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    const writes: string[] = [];
    const completion = pending.then(() => { if (old()) writes.push("old success"); }).finally(() => { if (old()) writes.push("old unlock"); });
    session.invalidate();
    const current = session.capture();
    release();
    await completion;
    expect(writes).toEqual([]);
    expect(current()).toBe(true);
  });
  it("invalidates every prior request, including error callbacks", () => {
    const session = createSessionEpoch();
    const first = session.capture();
    const second = session.capture();
    session.invalidate();
    expect(first()).toBe(false);
    expect(second()).toBe(false);
    expect(session.capture()()).toBe(true);
  });
});
