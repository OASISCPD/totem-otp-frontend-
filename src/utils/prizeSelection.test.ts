import { describe, expect, it } from "vitest";
import { resolvePrizeSelection, selectPrize } from "./prizeSelection";

describe("prize selection", () => {
  it("replaces the single choice and ignores repeated taps", () => {
    expect(selectPrize([1], 2, 1)).toEqual([2]);
    expect(selectPrize([2], 2, 1)).toEqual([2]);
  });
  it("supports a future multi-prize limit without exceeding it", () => {
    expect(selectPrize([1], 2, 2)).toEqual([1, 2]);
    expect(selectPrize([1, 2], 3, 2)).toEqual([1, 2]);
    expect(selectPrize([1, 2], 1, 2)).toEqual([2]);
  });
  it("removes unavailable choices and selects the sole available prize", () => {
    expect(resolvePrizeSelection([1], [2, 3], 1)).toEqual([]);
    expect(resolvePrizeSelection([], [2], 1)).toEqual([2]);
    expect(resolvePrizeSelection([1, 2], [1, 2], 1)).toEqual([1]);
    expect(resolvePrizeSelection([], [], 1)).toEqual([]);
  });
});
