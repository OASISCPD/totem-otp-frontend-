const STATUS_HINTS: Record<string, string> = {
  sin_papel: "¡Nos quedamos sin papel! Avisale a nuestro equipo para que podamos ayudarte a continuar.",
  imprimiendo: "La impresora está ocupada. Esperá a que termine e intentá de nuevo.",
  ticket_en_bandeja:
    "¡Hay un ticket esperando para ser retirado! Sacalo de la bandeja para poder continuar.",
  impresora_inactiva:
    "¡La impresora no está respondiendo! No te preocupes, nuestro equipo puede ayudarte a resolverlo.",
  timeout: "La impresión tardó demasiado. Tu voucher sigue activo; pedí ayuda al personal.",
  error: "No se pudo imprimir el ticket. Tu voucher sigue activo; pedí ayuda al personal.",
};

export function normalizeGen2PrinterCode(code?: string): string {
  return String(code ?? "").trim().toLowerCase();
}

export function userMessageForGen2PrinterCode(
  code: string,
  printerMessage?: string,
): string {
  const hint = STATUS_HINTS[normalizeGen2PrinterCode(code)];
  if (hint) return hint;
  const detail = String(printerMessage ?? "").trim();
  if (detail) return detail;
  return "No se pudo imprimir el ticket. Tu voucher sigue activo; podés reintentar.";
}