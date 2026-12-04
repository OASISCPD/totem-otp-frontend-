import { queryOptions } from "@tanstack/react-query";
import { API_V1_URL, API_V2_URL } from "../config/api";
import { getAuthHeaders } from "../utils/authSession";
import type { CampaignAvailabilityResponse } from "./useCampaignAvailability";

function parseAvailability(raw: string): CampaignAvailabilityResponse & { error?: string } {
  try {
    return (raw ? JSON.parse(raw) : {}) as CampaignAvailabilityResponse & { error?: string };
  } catch {
    throw new Error("Respuesta inválida del servidor");
  }
}

export function campaignAvailabilityQueryOptions(nDocumento: string, version: "v1" | "v2") {
  const dni = nDocumento.trim();
  return queryOptions({
    queryKey: ["campaign-availability", version, dni],
    enabled: Boolean(dni),
    queryFn: async ({ signal }) => {
      const endpoint = version === "v2" ? `${API_V2_URL}/campaign-validate` : `${API_V1_URL}/campaign/consultar-campanas-disponibles`;
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ n_documento: dni }),
        signal,
      });
      if (!response.ok) {
        const payload = parseAvailability(await response.text());
        throw new Error(payload.error || payload.message || "Error al consultar campañas");
      }
      return parseAvailability(await response.text());
    },
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
