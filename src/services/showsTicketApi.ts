import { API_V1_URL } from "../config/api";
import { getAuthHeaders } from "../utils/authSession";

export interface ShowsProductoEntradaInfo {
  id_producto_entrada: string;
  titulo: string;
  descripcion: string;
}

export interface ShowsEventoInfo {
  id_evento: string;
  nombre: string;
  fecha_desde: string | null;
  fecha_hasta: string | null;
  hora_inicio: string | null;
  hora_final: string | null;
  descripcion: string | null;
}

export interface ShowsTicketQrData {
  id_ticket: string;
  id_compra: string;
  id_producto_entrada: string;
  valor_qr: string;
  estado: string;
  emitido: string;
  canjeado: string | null;
  id_cliente: string | null;
  producto: ShowsProductoEntradaInfo;
  evento: ShowsEventoInfo | null;
}

type ShowsTicketApiBody = {
  ok?: boolean;
  message?: string;
  code?: string;
  data?: ShowsTicketQrData;
};

export async function fetchShowsTicketByQr(
  ticketQr: string,
): Promise<ShowsTicketQrData> {
  const trimmed = ticketQr.trim();
  const url = new URL(`${API_V1_URL}/shows/ticket`);
  url.searchParams.set("ticket_qr", trimmed);

  const startedAt = performance.now();
  const response = await fetch(url.toString(), {
    headers: {
      Accept: "application/json",
      ...getAuthHeaders(),
    },
  });

  let body: ShowsTicketApiBody = {};
  const rawText = await response.text();
  try {
    body = rawText ? (JSON.parse(rawText) as ShowsTicketApiBody) : {};
  } catch {
    body = {};
  }

  const elapsedMs = Math.round(performance.now() - startedAt);
  console.log("[shows-ticket] API response", {
    ticket_qr: trimmed,
    httpStatus: response.status,
    elapsedMs,
    body,
  });

  if (response.status === 200 && body.ok && body.data) {
    return body.data;
  }

  const message =
    body.message?.trim() ||
    (response.status === 404
      ? "Este código de entrada no existe o no es válido."
      : "No pudimos consultar la entrada.");

  throw Object.assign(new Error(message), {
    httpStatus: response.status,
    code: body.code,
  });
}