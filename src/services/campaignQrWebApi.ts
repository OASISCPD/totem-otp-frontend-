import { API_V1_URL } from "../config/api";
import { getAuthHeaders } from "../utils/authSession";
import type { PrizeResponse } from "./prizeApi";

/** QR web con al menos una fila en `conversiones` (cuenta_conversiones >= 1). */
export const QR_WEB_ALREADY_CONVERTED_MESSAGE =
  "¡Este premio ya fue canjeado! Si creés que hubo un error, acercate a Atención al Cliente para que podamos ayudarte.";

export function isQrWebAlreadyConvertedError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const message = error.message.trim();
  return (
    message === QR_WEB_ALREADY_CONVERTED_MESSAGE ||
    message === "Este premio ya ha sido canjeado" ||
    /ya (fue canjeado|se convirti)/i.test(message)
  );
}

export interface QrAccionWebCampana {
  cantidad: number | null;
  celular: string | null;
  costo: string | null;
  cuenta_conversiones: number | null;
  descripcion_premio: string | null;
  es_ticket?: number | null;
  detalle_campana: string | null;
  dias_antiguedad: number | null;
  dias_vigencia_reclamo: number | null;
  email: string | null;
  estado_qr: string | null;
  fecha_desde: string | null;
  fecha_hasta: string | null;
  id_accion_web: number | null;
  id_campana: number | null;
  id_premio: number | null;
  monto: string | null;
  nombre_apellido: string | null;
  nombre_campana: string | null;
  qr_accion_web: string | null;
}

export function validateQrAccionWebCampana(
  data: QrAccionWebCampana | null | undefined,
): string | null {
  if (!data) return "Este código QR no existe o es incorrecto.";
  const redemptions = Number(data.cuenta_conversiones ?? 0);
  if (redemptions >= 1) return QR_WEB_ALREADY_CONVERTED_MESSAGE;
  const diasAntiguedad = Number(data.dias_antiguedad ?? 0);
  const diasVigencia = Number(data.dias_vigencia_reclamo ?? 0);
  if (diasAntiguedad > diasVigencia) {
    return "Este QR está fuera del plazo de reclamo.";
  }
  if (String(data.estado_qr ?? "").toUpperCase() === "VENCIDO") {
    return "Este QR está vencido.";
  }
  if (!data.id_campana || !data.id_premio) {
    return "No se pudo resolver la promoción o el premio de este QR.";
  }
  return null;
}

export async function fetchCampanaByQrAccionWeb(
  qrAccionWeb: string,
): Promise<QrAccionWebCampana> {
  const url = new URL(`${API_V1_URL}/campaign/traer-campana-atc`);
  url.searchParams.set("qr_accion_web", qrAccionWeb.trim());

  const response = await fetch(url.toString(), {
    headers: {
      Accept: "application/json",
      ...getAuthHeaders(),
    },
  });

  if (response.status === 404) {
    throw new Error("Este código QR no existe o es incorrecto.");
  }

  if (!response.ok) {
    let message = "No se pudo consultar el QR web.";
    try {
      const body = await response.json();
      message = body.message || body.error || message;
    } catch {
      // ignore
    }
    throw new Error(message);
  }

  const body = await response.json();
  if (!body.ok) {
    throw new Error(body.message || "No se pudo consultar el QR web.");
  }

  const campana = { ...body } as QrAccionWebCampana & { ok?: boolean };
  delete campana.ok;
  const validationError = validateQrAccionWebCampana(campana);
  if (validationError) {
    throw new Error(validationError);
  }

  return campana;
}

export function mapQrWebCampanaToPrizeResponse(
  campana: QrAccionWebCampana,
): PrizeResponse {
  return {
    prizes: [
      {
        id_premio: Number(campana.id_premio),
        descripcion_premio:
          campana.descripcion_premio?.trim() || "Premio web",
        estado: "ACTIVO",
        es_ticket: Number(campana.es_ticket ?? 0) === 1 ? 1 : 0,
      },
    ],
    premio_compuesto: 0,
    tiene_config: false,
    id_campana: Number(campana.id_campana),
    nombre_campana: campana.nombre_campana ?? undefined,
  };
}
