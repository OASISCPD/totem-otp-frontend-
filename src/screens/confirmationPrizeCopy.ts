export type ConfirmationPrizeRow = {
  descripcion_premio: string;
  estado: string;
  es_ticket?: number | boolean | null;
};

export function confirmationPrizeSubtitle(prize: ConfirmationPrizeRow): string {
  if (Number(prize.es_ticket ?? 0) === 1) {
    return "Crédito promocional canjeable";
  }
  return "Beneficio disponible para canjear";
}

export function confirmationPrizeStatusLabel(estado: string): string | null {
  const normalized = String(estado ?? "").trim().toUpperCase();
  if (!normalized) return null;
  return normalized;
}
