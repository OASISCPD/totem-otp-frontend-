import { API_V1_URL, API_V2_URL } from "../config/api";
import { getAuthHeaders } from "../utils/authSession";
import { PrizeFetchError, type PrizeErrorPayload } from "../utils/prizeErrorMessage";
import {
  fetchCampanaByQrAccionWeb,
  mapQrWebCampanaToPrizeResponse,
} from "./campaignQrWebApi";

export interface PrizeValidation {
  habilitado: boolean;
  vigente?: boolean;
  con_stock?: boolean;
  accesible_dni?: boolean;
  disponible_frecuencia?: boolean;
  mensaje_segmentacion?: string;
  mensaje_frecuencia?: string;
  mensaje_bloqueo?: string;
  stock_disponible?: number | null;
}

export interface PrizeRecord {
  id_premio: number;
  descripcion_premio: string;
  estado: string;
  es_ticket?: number | boolean | null;
  validacion?: PrizeValidation;
}

export interface PrizeResponse {
  prizes: PrizeRecord[];
  premio_compuesto: 0 | 1;
  tiene_config: boolean;
  id_campana?: number;
  nombre_campana?: string;
  codigo_campana?: string;
}

async function parsePrizePayload(
  response: Response,
): Promise<PrizeResponse> {
  const data = await response.json().catch(() => ({} as Record<string, unknown>));

  if (!response.ok || data.ok === false) {
    const payload = data as PrizeErrorPayload & { ok?: boolean };
    const fallback =
      response.status === 404
        ? "No se encontraron premios para este sorteo."
        : "Error al obtener premios";
    throw new PrizeFetchError(payload, fallback, response.status);
  }

  return {
    prizes: (data.prizes ?? []) as PrizeRecord[],
    premio_compuesto: Number(data.premio_compuesto) === 1 ? 1 : 0,
    tiene_config: data.tiene_config === true,
    id_campana: data.id_campana != null ? Number(data.id_campana) : undefined,
    nombre_campana:
      typeof data.nombre_campana === "string" ? data.nombre_campana : undefined,
    codigo_campana:
      typeof data.codigo_campana === "string" ? data.codigo_campana : undefined,
  };
}

export async function fetchPrizesByCampaignId(
  campaignId: string | number,
  nDocumento?: string,
): Promise<PrizeResponse> {
  const dni = String(nDocumento ?? "").trim();
  const query = dni ? `?n_documento=${encodeURIComponent(dni)}` : "";
  const response = await fetch(
    `${API_V1_URL}/prize/${encodeURIComponent(String(campaignId))}${query}`,
    {
      headers: {
        Accept: "application/json",
        ...getAuthHeaders(),
      },
    },
  );
  return parsePrizePayload(response);
}

export async function fetchPrizeFromQrWeb(
  qrAccionWeb: string,
): Promise<PrizeResponse> {
  const campana = await fetchCampanaByQrAccionWeb(qrAccionWeb);
  return mapQrWebCampanaToPrizeResponse(campana);
}

export async function fetchPrizeFromQrLocal(
  campaignCode: string,
  prizeId: number,
  nDocumento?: string,
): Promise<PrizeResponse> {
  const dni = String(nDocumento ?? "").trim();
  const query = dni ? `?n_documento=${encodeURIComponent(dni)}` : "";
  const response = await fetch(
    `${API_V2_URL}/prize/${encodeURIComponent(campaignCode)}/${encodeURIComponent(String(prizeId))}${query}`,
    {
      headers: {
        Accept: "application/json",
        ...getAuthHeaders(),
      },
    },
  );
  return parsePrizePayload(response);
}
