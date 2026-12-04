import { useEffect, useState } from "react";
import { API_V1_URL } from "../config/api";
import { getAuthHeaders } from "../utils/authSession";

interface EventPrize {
  id_premio: number;
  descripcion_premio: string;
  estado: string;
}

type RawEvent = {
  id_campana: number | string;
  nombre_campana: string;
  detalle_campana: string;
  fecha_desde: string;
  fecha_hasta: string;
  estado: string;
  es_evento: number | string;
  es_totem: number | string;
  tipo_evento: string;
  hora_evento_inicio: string;
  hora_evento_final: string;
  estado_evento: number | string;
  id_campana_relacionada: number | string | null;
  cantidad_premios?: number | string | null;
  participo?: number | string | boolean | null;
};

export interface CheckInEvent {
  id: string;
  campaignId: number;
  conversionCampaignId: number;
  relatedCampaignId: number | null;
  title: string;
  subtitle: string;
  schedule: string;
  venue: string;
  disabled: boolean;
  eventType: string;
  prizeCount: number;
  participated?: boolean;
}

function toNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatEventDate(dateString: string): string {
  if (!dateString) return "";

  try {
    return new Date(dateString).toLocaleDateString("es-AR", {
      day: "2-digit",
      month: "2-digit",
    });
  } catch {
    return "";
  }
}


function mapEvent(rawEvent: RawEvent): CheckInEvent {
  const campaignId = toNumber(rawEvent.id_campana);
  const relatedCampaignId = toNumber(rawEvent.id_campana_relacionada);
  const prizeCount = toNumber(rawEvent.cantidad_premios);
  const startDate = formatEventDate(
    rawEvent.hora_evento_inicio || rawEvent.fecha_desde,
  );
  const endDate = formatEventDate(
    rawEvent.hora_evento_final || rawEvent.fecha_hasta,
  );
  const eventTypeLabel =
    rawEvent.tipo_evento === "sorteo"
      ? "Sorteo"
      : rawEvent.tipo_evento || "Evento";
  const isActiveCampaign = String(rawEvent.estado || "").toUpperCase() === "ACTIVA";
  const isActiveEvent = toNumber(rawEvent.estado_evento) === 1;
  const participated =
    rawEvent.participo === true ||
    rawEvent.participo === 1 ||
    rawEvent.participo === "1" ||
    String(rawEvent.participo ?? "").toLowerCase() === "true";

  return {
    id: String(campaignId),
    campaignId,
    conversionCampaignId: relatedCampaignId || campaignId,
    relatedCampaignId: relatedCampaignId || null,
    title: rawEvent.nombre_campana,
    subtitle: rawEvent.detalle_campana || eventTypeLabel,
    schedule:
      startDate && endDate && startDate !== endDate
        ? `${startDate} al ${endDate}`
        : startDate || String(rawEvent.estado || ""),
    venue: eventTypeLabel,
    disabled: !isActiveCampaign || !isActiveEvent || prizeCount <= 0 || participated,
    eventType: rawEvent.tipo_evento || "evento",
    prizeCount,
    participated,
  };
}

export async function fetchPrizesByCampaignId(
  campaignId: number,
  nDocumento?: string,
): Promise<EventPrize[]> {
  const dni = String(nDocumento ?? "").trim();
  const query = dni ? `?n_documento=${encodeURIComponent(dni)}` : "";
  const response = await fetch(`${API_V1_URL}/prize/${campaignId}${query}`, {
    headers: {
      Accept: "application/json",
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    if (response.status === 404) {
      return [];
    }
    throw new Error("Error al obtener premios del evento");
  }

  const rawBody = await response.text();
  let data: { ok?: boolean; prizes?: EventPrize[]; message?: string } = {};

  try {
    data = rawBody ? JSON.parse(rawBody) : {};
  } catch {
    throw new Error(
      rawBody || "Respuesta inválida al obtener premios del evento",
    );
  }

  if (data.ok) {
    return data.prizes as EventPrize[];
  }

  throw new Error(data.message || "Error al obtener premios del evento");
}

export function useEventData(userDni?: string) {
  const [events, setEvents] = useState<CheckInEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let isMounted = true;

    const fetchEvents = async () => {
      try {
        setLoading(true);
        const endpoint = userDni
          ? `${API_V1_URL}/events/by-document?n_documento=${encodeURIComponent(userDni)}`
          : `${API_V1_URL}/events`;

        const response = await fetch(endpoint, {
          signal: controller.signal,
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            ...getAuthHeaders(),
          },
        });

        if (!isMounted) return;

        if (!response.ok) {
          if (response.status === 404) {
            setEvents([]);
            setError(null);
          } else {
            setEvents([]);
            setError("Error al obtener eventos");
          }
          return;
        }

        const rawBody = await response.text();
        let data: { ok?: boolean; events?: RawEvent[]; message?: string } = {};

        try {
          data = rawBody ? JSON.parse(rawBody) : {};
        } catch {
          if (!isMounted) return;
          const fallbackMessage = rawBody
            ? "El endpoint /events respondió con un formato inválido."
            : "El endpoint /events respondió sin contenido.";
          setEvents([]);
          setError(fallbackMessage);
          return;
        }

        if (!isMounted) return;

        if (data.ok) {
          const rawEvents = Array.isArray(data.events)
            ? (data.events as RawEvent[])
            : [];

          const mappedEvents: CheckInEvent[] = [];
          for (const event of rawEvents) {
            if (
              toNumber(event.es_evento) === 1 &&
              toNumber(event.es_totem) === 1
            ) {
              mappedEvents.push(mapEvent(event));
            }
          }

          setEvents(mappedEvents);
          setError(null);
        } else {
          setEvents([]);
          setError(data.message || "Error al obtener eventos");
        }
      } catch (err) {
        if (!isMounted) return;
        console.error("Error fetching events:", err);
        setEvents([]);
        setError("Error de conexión");
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchEvents();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [userDni]);

  return { events, loading, error };
}
