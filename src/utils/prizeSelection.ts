/** Selection rules are independent of the current single-prize submission API. */
export function selectPrize(selected: number[], prizeId: number, limit: number): number[] {
  if (limit <= 0) return [];
  if (limit === 1) return [prizeId];
  if (selected.includes(prizeId)) return selected.filter((id) => id !== prizeId);
  return selected.length < limit ? [...selected, prizeId] : selected;
}

export function resolvePrizeSelection(selected: number[], available: number[], limit: number): number[] {
  if (limit <= 0) return [];
  const availableIds = new Set(available);
  const valid = [...new Set(selected)].filter((id) => availableIds.has(id)).slice(0, limit);
  return valid.length === 0 && available.length === 1 ? [available[0]] : valid;
}
