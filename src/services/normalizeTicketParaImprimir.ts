import type { TicketEndpointBody } from "./ticketEndpoints";
import type { TicketForPrinting } from "./mapGen2Ticket";

function pickString(...values: unknown[]): string | undefined {
  for (const value of values) {
    const normalized = String(value ?? "").trim();
    if (normalized) return normalized;
  }
  return undefined;
}

function pickNumber(...values: unknown[]): number | undefined {
  for (const value of values) {
    const num = Number(value);
    if (Number.isFinite(num)) return num;
  }
  return undefined;
}

/** Evita que `amount: 0` en ticket_para_imprimir tape ticket_info.amount (monto real). */
function pickTicketAmount(...values: unknown[]): number | undefined {
  const positive: number[] = [];
  for (const value of values) {
    const num = Number(value);
    if (Number.isFinite(num) && num > 0) positive.push(num);
  }
  if (positive.length > 0) return Math.max(...positive);
  for (const value of values) {
    const num = Number(value);
    if (Number.isFinite(num) && num >= 0) return num;
  }
  return undefined;
}

function daysBetween(printDate: string, expirationDate: string): number | undefined {
  const start = new Date(printDate);
  const end = new Date(expirationDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return undefined;
  const diff = Math.ceil((end.getTime() - start.getTime()) / 86_400_000);
  return Math.max(0, diff);
}

/**
 * Arma `ticket_para_imprimir` cuando el micro/TITO manda datos en `ticket` o `ticket_info`
 * y el objeto dedicado viene vacío o incompleto.
 */
export function normalizeTicketParaImprimir(
  body: TicketEndpointBody,
): TicketForPrinting {
  const para = (body.ticket_para_imprimir ?? {}) as Record<string, unknown>;
  const ticket = (body.ticket ?? {}) as Record<string, unknown>;
  const info = (body.ticket_info ?? {}) as Record<string, unknown>;

  const validation_number = pickString(
    para.validation_number,
    ticket.validation_number,
    info.validation_number,
  );

  const print_date = pickString(
    para.print_date,
    info.print_date,
    ticket.print_date,
  );

  const expiration_date = pickString(
    para.expiration_date,
    ticket.expiration_date,
    info.expiration_date,
  );

  let dias_para_vencer = pickNumber(para.dias_para_vencer);
  if (dias_para_vencer == null && print_date && expiration_date) {
    dias_para_vencer = daysBetween(print_date, expiration_date);
  }

  return {
    validation_number,
    validation_number_formateado: pickString(para.validation_number_formateado),
    vale_numero: pickString(
      para.vale_numero,
      info.seq_num,
      ticket.seq_num,
      validation_number,
    ),
    location: pickString(para.location, ticket.location, info.location),
    address1: pickString(para.address1, ticket.address1, info.address1, "Sala"),
    address2: pickString(para.address2, ticket.address2),
    tipo_ticket: pickString(
      para.tipo_ticket,
      ticket.title,
      info.ticket_type_label,
      "Promocional",
    ),
    title: pickString(para.title, ticket.title),
    monto_en_letras: pickString(
      para.monto_en_letras,
      info.monto_en_letras,
      ticket.monto_en_letras,
    ),
    amount: pickTicketAmount(
      para.amount,
      info.amount,
      ticket.amount,
      para.monto,
      info.monto,
      ticket.monto,
    ),
    print_date,
    dias_para_vencer,
    expiration_date,
  };
}

export function hasTicketPrintPayload(payload: TicketForPrinting): boolean {
  const validation = String(payload.validation_number ?? "").trim();
  const printDate = String(payload.print_date ?? "").trim();
  return validation.length > 0 && printDate.length > 0;
}