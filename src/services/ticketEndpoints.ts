import { API_V1_URL } from "../config/api";
import { getAuthHeaders } from "../utils/authSession";

export type TicketEndpointBody = {
  ok?: boolean;
  message?: string;
  error?: string;
  estado_voucher?: string;
  ticket?: unknown;
  ticket_info?: unknown;
  ticket_para_imprimir?: Record<string, unknown>;
};

export type TicketEndpointError = Error & {
  status: number;
  body: TicketEndpointBody;
};

function createEndpointError(
  message: string,
  status: number,
  body: TicketEndpointBody,
): TicketEndpointError {
  const error = new Error(message) as TicketEndpointError;
  error.status = status;
  error.body = body;
  return error;
}

async function getTicketEndpoint(
  path: string,
  query: Record<string, string>,
): Promise<TicketEndpointBody> {
  const params = new URLSearchParams(query);
  const response = await fetch(`${API_V1_URL}/${path}?${params.toString()}`, {
    method: "GET",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...getAuthHeaders(),
    },
  });

  const rawText = await response.text();
  let body: TicketEndpointBody = {};
  try {
    body = rawText ? (JSON.parse(rawText) as TicketEndpointBody) : {};
  } catch {
    body = { error: rawText || "Respuesta inválida del servidor." };
  }

  if (!response.ok) {
    throw createEndpointError(
      body.error || body.message || `Error HTTP ${response.status}`,
      response.status,
      body,
    );
  }

  return body;
}

function isPendingPrintError(error: unknown): error is TicketEndpointError {
  if (!error || typeof error !== "object") return false;
  const candidate = error as Partial<TicketEndpointError>;
  const message = `${candidate.body?.error ?? ""} ${candidate.message ?? ""}`;
  return (
    candidate.status === 401 &&
    /estado actual:\s*PENDIENTE_IMPRESION\b/i.test(message)
  );
}

export async function confirmTicketPrintForVoucher(
  qrVoucher: string,
  action: "commit" | "rollback",
): Promise<TicketEndpointBody> {
  const body = await getTicketEndpoint("confirmar_impresion_voucher", {
    qr_voucher: qrVoucher,
    accion: action,
  });

  const expectedState = action === "commit" ? "CANJEADO" : "ACTIVO";
  if (body.estado_voucher !== expectedState) {
    throw createEndpointError(
      `El cierre ${action} no confirmó el estado esperado del voucher.`,
      502,
      body,
    );
  }
  return body;
}

export async function requestTicketForVoucher(
  qrVoucher: string,
  allowPendingRecovery = true,
): Promise<TicketEndpointBody> {
  try {
    const body = await getTicketEndpoint("canjear_voucher", {
      qr_voucher: qrVoucher,
      estado_voucher: "CANJEADO",
    });
    return body;
  } catch (error) {
    if (!allowPendingRecovery || !isPendingPrintError(error)) throw error;

    // El rollback de recuperación es único y solo habilita un nuevo intento
    // si el backend confirma que el voucher volvió a ACTIVO.
    await confirmTicketPrintForVoucher(qrVoucher, "rollback");
    return requestTicketForVoucher(qrVoucher, false);
  }
}

export async function redeemVoucher(qrVoucher: string): Promise<TicketEndpointBody> {
  return getTicketEndpoint("canjear_voucher", {
    qr_voucher: qrVoucher,
    estado_voucher: "CANJEADO",
  });
}
