import { useQuery } from "@tanstack/react-query";
import { campaignAvailabilityQueryOptions } from "./campaignAvailabilityQuery";

export type CampaignAvailabilityPremio = {
  id_premio: number;
  estado: string;
  vigente: boolean;
  stock_disponible: number;
  con_stock: boolean;
  tiene_segmento_propio: boolean;
  accesible_dni: boolean;
  mensaje_segmentacion: string;
  disponible_frecuencia: boolean;
  mensaje_frecuencia: string;
};

export type CampaignAvailabilityItem = {
  id_campana: number;
  nombre_campana: string;
  detalle_campana: string;
  fecha_desde: string;
  fecha_hasta: string;
  codigo_campana: string;
  tipo_campana: string;
  estado: string;
  validaciones: {
    disponible: boolean;
    razones_bloqueo: string[];
    detalles: Record<string, unknown> & {
      premios?: CampaignAvailabilityPremio[];
      participacion_previa?: {
        ya_participo_esta_campana?: boolean;
        participaciones_esta_campana?: number;
        participaciones_totales_sistema?: number;
        mensaje?: string;
        pasa?: boolean;
      };
    };
  };
};

export type CampaignAvailabilityResponse = {
  message: string;
  n_documento: string;
  resumen: {
    total_campanas: number;
    disponibles: number;
    no_disponibles: number;
  };
  campanas: CampaignAvailabilityItem[];
};

export function useCampaignAvailability(nDocumento: string, version: "v1" | "v2" = "v1") {
  const query = useQuery(campaignAvailabilityQueryOptions(nDocumento, version));
  const error = nDocumento.trim()
    ? query.error?.message ?? null
    : "Se requiere un DNI válido.";
  return { data: error ? null : query.data ?? null, loading: query.isFetching, error, refetch: query.refetch };
}
