import { getGen2TerminalId, type Gen2Ticket } from "./gen2Printer";

export type TicketForPrinting = {
  validation_number?: unknown;
  validation_number_formateado?: unknown;
  vale_numero?: unknown;
  location?: unknown;
  address1?: unknown;
  address2?: unknown;
  tipo_ticket?: unknown;
  title?: unknown;
  monto_en_letras?: unknown;
  amount?: unknown;
  print_date?: unknown;
  expiration_date?: unknown;
  dias_para_vencer?: unknown;
};

const DEFAULT_MACHINE_ID = "2000000000";

function requiredString(value: unknown, field: string): string {
  const normalized = String(value ?? "").trim();
  if (!normalized) throw new Error(`Falta ${field} en ticket_para_imprimir.`);
  return normalized;
}

function formatValidationNumber(raw: string): string {
  if (!/^\d{18}$/.test(raw)) {
    throw new Error("validation_number debe tener 18 dígitos.");
  }
  return `${raw.slice(0, 2)}-${raw.slice(2, 6)}-${raw.slice(6, 10)}-${raw.slice(10, 14)}-${raw.slice(14, 18)}`;
}

function resolveFormattedValidationNumber(
  rawNumber: string,
  rawFormatted: unknown,
): string {
  const formatted = String(rawFormatted ?? "").trim();
  if (!formatted) return formatValidationNumber(rawNumber);

  if (!/^\d{2}-\d{4}-\d{4}-\d{4}-\d{4}$/.test(formatted)) {
    throw new Error("validation_number_formateado tiene un formato inválido.");
  }
  return formatted;
}

function parsePrintDate(value: unknown): Date {
  const raw = requiredString(value, "print_date");
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    throw new Error("print_date no es una fecha ISO válida.");
  }
  return date;
}

function formatLocalDate(date: Date): { fecha: string; hora: string } {
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return { fecha: `${dd}/${mm}/${yyyy}`, hora: `${hh}:${min}:${ss}` };
}

export function mapGen2Ticket(payload: TicketForPrinting): Gen2Ticket {
  const validationNumber = requiredString(
    payload.validation_number,
    "validation_number",
  );
  const printDate = parsePrintDate(payload.print_date);
  const amount = Number(payload.amount);
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error("amount debe ser un número mayor o igual a cero.");
  }

  let daysToExpire = Number(payload.dias_para_vencer);
  if (
    (!Number.isInteger(daysToExpire) || daysToExpire < 0) &&
    payload.print_date &&
    payload.expiration_date
  ) {
    const start = parsePrintDate(payload.print_date);
    const end = parsePrintDate(payload.expiration_date);
    daysToExpire = Math.max(
      0,
      Math.ceil((end.getTime() - start.getTime()) / 86_400_000),
    );
  }
  if (!Number.isInteger(daysToExpire) || daysToExpire < 0) {
    throw new Error("dias_para_vencer debe ser un entero mayor o igual a cero.");
  }

  const { fecha, hora } = formatLocalDate(printDate);
  const montoEnLetras = String(payload.monto_en_letras ?? "").trim();
  return {
    barcode: resolveFormattedValidationNumber(
      validationNumber,
      payload.validation_number_formateado,
    ),
    casino: "WELCOME",
    salaLabel: requiredString(payload.address1, "address1"),
    sala: requiredString(payload.location, "location"),
    tipo: requiredString(payload.tipo_ticket, "tipo_ticket"),
    terminal: getGen2TerminalId(),
    fecha,
    hora,
    nro: requiredString(payload.vale_numero, "vale_numero"),
    importe: amount.toFixed(2),
    importeTxt: montoEnLetras,
    vigencia: String(daysToExpire),
    maquina: String(
      import.meta.env.VITE_GEN2_MACHINE_ID || DEFAULT_MACHINE_ID,
    ).trim(),
    pie: "OGMS",
  };
}
