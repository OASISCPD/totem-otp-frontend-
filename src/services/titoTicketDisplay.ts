import type { TicketEndpointBody } from "./ticketEndpoints";
import type { TicketForPrinting } from "./mapGen2Ticket";
import { normalizeTicketParaImprimir } from "./normalizeTicketParaImprimir";

export type TitoTicketDisplayFields = {
  importe?: number;
  moneda?: "ARS";
  ticket_tipo?: string;
  ticket_title?: string;
  ticket_vale_numero?: string;
  ticket_validation?: string;
  ticket_venue_primary?: string;
  ticket_venue_secondary?: string;
  ticket_location?: string;
  ticket_print_iso?: string;
  ticket_expiration_iso?: string;
  ticket_vigencia_days?: number;
};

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

/** Campos para la animación «Retirá tu ticket» (mismos datos que `ticket_para_imprimir`). */
export function buildTitoTicketDisplay(
  body: TicketEndpointBody,
  normalized?: TicketForPrinting,
): TitoTicketDisplayFields {
  const para = (body.ticket_para_imprimir ?? {}) as Record<string, unknown>;
  const merged = normalized ?? normalizeTicketParaImprimir(body);
  const importe = (() => {
    const n = Number(merged.amount);
    return Number.isFinite(n) ? n : undefined;
  })();
  return {
    importe,
    moneda: "ARS",
    ticket_tipo: pickString(para.tipo_ticket, merged.tipo_ticket),
    ticket_title: pickString(para.title, merged.title),
    ticket_vale_numero: pickString(para.vale_numero, merged.vale_numero),
    ticket_validation: pickString(
      para.validation_number_formateado,
      para.validation_number,
      merged.validation_number,
    ),
    ticket_venue_primary: pickString(para.address1, merged.address1),
    ticket_venue_secondary: pickString(para.address2),
    ticket_location: pickString(para.location, merged.location),
    ticket_print_iso: pickString(para.print_date, merged.print_date),
    ticket_expiration_iso: pickString(para.expiration_date, merged.expiration_date),
    ticket_vigencia_days: pickNumber(para.dias_para_vencer, merged.dias_para_vencer),
  };
}