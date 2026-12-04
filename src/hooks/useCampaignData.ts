import { useState, useEffect } from "react";
import { API_V1_URL } from "../config/api";
import { getAuthHeaders } from "../utils/authSession";

export interface Campaign {
  source?: "cashable";
  apiVersion?: "v2";
  id: string;
  title: string;
  subtitle: string;
  image: string;
  tag?: string;
  tagColor?: string;
  disabled?: boolean;
  prizeCount?: number;
  participated?: boolean;
  startsAt?: string;
  endsAt?: string;
  reusable?: boolean;
}

type RawCampaign = {
  id_campana: number;
  nombre_campana: string;
  detalle_campana: string;
  estado: string;
  cantidad_premios: number | string | null;
  participo?: number | string | boolean | null;
  fecha_desde?: string | null;
  fecha_hasta?: string | null;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  hora_desde?: string | null;
  hora_hasta?: string | null;
  hora_inicio?: string | null;
  hora_fin?: string | null;
  hora_evento_inicio?: string | null;
  hora_evento_final?: string | null;
  es_reutilizable?: number | string | boolean | null;
};

function getFirstString(
  ...values: Array<string | null | undefined>
): string | undefined {
  for (const value of values) {
    const normalized = String(value ?? "").trim();
    if (normalized) return normalized;
  }
  return undefined;
}

function combineDateAndTime(
  dateValue?: string,
  timeValue?: string,
): string | undefined {
  const date = String(dateValue ?? "").trim();
  const time = String(timeValue ?? "").trim();

  if (date && time) {
    const normalizedTime = /^\d{2}:\d{2}$/.test(time) ? `${time}:00` : time;
    return `${date}T${normalizedTime}`;
  }

  return date || time || undefined;
}

function mapCampaign(c: RawCampaign): Campaign {
  const prizeCount = Number(c.cantidad_premios ?? 0);
  const participated =
    c.participo === true ||
    c.participo === 1 ||
    c.participo === "1" ||
    String(c.participo ?? "").toLowerCase() === "true";
  const reusable =
    c.es_reutilizable === true ||
    c.es_reutilizable === 1 ||
    c.es_reutilizable === "1" ||
    String(c.es_reutilizable ?? "").toLowerCase() === "true";
  const startDate = getFirstString(
    c.fecha_desde,
    c.fecha_inicio,
    c.starts_at,
  );
  const endDate = getFirstString(
    c.fecha_hasta,
    c.fecha_fin,
    c.ends_at,
  );
  const startTime = getFirstString(
    c.hora_desde,
    c.hora_inicio,
    c.hora_evento_inicio,
  );
  const endTime = getFirstString(
    c.hora_hasta,
    c.hora_fin,
    c.hora_evento_final,
  );
  const disabledByStock = prizeCount <= 0;
  const disabledByParticipation = participated;

  return {
    id: c.id_campana.toString(),
    title: c.nombre_campana,
    subtitle: c.detalle_campana,
    image:
      "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=1473",
    tag: disabledByParticipation ? "YA PARTICIPASTE" : c.estado,
    tagColor: c.estado === "ACTIVA" ? "#10b981" : "#3b82f6",
    disabled: disabledByStock || disabledByParticipation,
    prizeCount,
    participated,
    startsAt: combineDateAndTime(startDate, startTime),
    endsAt: combineDateAndTime(endDate, endTime),
    reusable,
  };
}

export interface Conversion {
  id_conversion: number;
  nombre_campana: string;
  fecha_conversion: string;
  descripcion_premio: string;
  vouchers_canjeados: string | null;
  tipo_campana?: string | null;
  es_totem?: number | string | null;
}

export function isTotemConversion(conv: Conversion): boolean {
  return Number(conv.es_totem) === 1;
}

export function filterTotemConversions(conversions: Conversion[]): Conversion[] {
  return conversions.filter(isTotemConversion);
}

export function formatDate(dateString: string): string {
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString("es-AR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return dateString;
  }
}

export function formatTime(dateString: string): string {
  try {
    const date = new Date(dateString);
    return date.toLocaleTimeString("es-AR", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  } catch {
    return "";
  }
}

export function useCampaignData(userDni: string) {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [conversions, setConversions] = useState<Conversion[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingConversions, setLoadingConversions] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const campaignsController = new AbortController();
    const conversionsController = new AbortController();
    let isMounted = true;

    const fetchCampaigns = async () => {
      try {
        setLoading(true);

        const campaignsUrl = userDni
          ? `${API_V1_URL}/campaign/by-document?n_documento=${encodeURIComponent(userDni)}`
          : `${API_V1_URL}/campaign`;

        const response = await fetch(campaignsUrl, {
          signal: campaignsController.signal,
          headers: {
            Accept: "application/json",
            ...getAuthHeaders(),
          },
        });

        if (!isMounted) return;

        if (!response.ok) {
          if (response.status === 404) {
            setCampaigns([]);
            setError(null);
          } else {
            setError("Error al obtener sorteos");
          }
          return;
        }

        const data = await response.json();
        if (!isMounted) return;

        if (data.ok) {
          const mappedCampaigns: Campaign[] = data.campaigns.map(
            (c: RawCampaign) => mapCampaign(c),
          );

          setCampaigns(mappedCampaigns);
          setError(null);
        } else {
          setError(data.message || "Error al obtener sorteos");
        }
      } catch (err) {
        if (!isMounted) return;
        console.error("Error fetching campaigns:", err);
        setError("Error de conexión");
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    const fetchConversions = async () => {
      try {
        setLoadingConversions(true);
        const response = await fetch(
          `${API_V1_URL}/conversion/${userDni}`,
          {
            signal: conversionsController.signal,
            headers: {
              Accept: "application/json",
              ...getAuthHeaders(),
            },
          },
        );

        if (!isMounted) return;

        if (!response.ok) {
          setConversions([]);
          return;
        }

        const data = await response.json();
        if (!isMounted) return;

        if (data.ok) {
          setConversions(filterTotemConversions(data.conversions ?? []));
        } else {
          setConversions([]);
        }
      } catch (err) {
        if (!isMounted) return;
        console.error("Error fetching conversions:", err);
      } finally {
        if (isMounted) {
          setLoadingConversions(false);
        }
      }
    };

    fetchCampaigns();
    if (userDni) {
      fetchConversions();
    } else {
      setConversions([]);
      setLoadingConversions(false);
    }

    return () => {
      isMounted = false;
      campaignsController.abort();
      conversionsController.abort();
    };
  }, [userDni]);

  return { campaigns, conversions, loading, loadingConversions, error };
}
