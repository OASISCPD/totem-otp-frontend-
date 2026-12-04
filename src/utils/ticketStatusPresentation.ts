const registeredAmountFormatter = new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  });

import { PrizeFetchError } from "./prizeErrorMessage";

export type TicketStatusKind = "expired" | "upcoming" | "unavailable";

export type TicketStatusPresentation = {
  statusBadge: string;
  pageTitle: string;
  pageSubtitle: string;
  alertTitle: string;
  alertBody: string;
  statusLabel: string;
  statusKind: TicketStatusKind;
};

const OUT_OF_DATE = new Set(["CAMPAIGN_OUT_OF_DATE", "PRIZE_OUT_OF_DATE"]);

function isNotYet(error: PrizeFetchError): boolean {
  return /TODAV[IÍ]A/i.test(error.message) || /NO DISPONIBLE TODAV/i.test(error.message);
}

export function formatTicketDate(value: string | null | undefined): string | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    return `${iso[3]}/${iso[2]}/${iso[1]}`;
  }
  return raw;
}

export function formatVigenciaRange(
  desde?: string | null,
  hasta?: string | null,
): string | null {
  const from = formatTicketDate(desde);
  const to = formatTicketDate(hasta);
  if (!from && !to) return null;
  return `Validez: ${from ?? "—"} al ${to ?? "—"}`;
}

export function formatImporteRegistrado(value: number | null | undefined): string | null {
  if (value == null || !Number.isFinite(value) || value <= 0) return null;
  return registeredAmountFormatter.format(value);
}

export function buildTicketStatusPresentation(
  error: PrizeFetchError,
  campaignName: string,
): TicketStatusPresentation {
  const promo = campaignName.trim() || "esta promoción";

  if (error.code && OUT_OF_DATE.has(error.code)) {
    if (isNotYet(error)) {
      return {
        statusBadge: "Próximamente",
        pageTitle: "Estado del ticket",
        pageSubtitle:
          "Verificamos tu cupón en el sistema central de promociones.",
        alertTitle: "Este voucher todavía no está activo",
        alertBody: `La promoción «${promo}» aún no comenzó su periodo de vigencia. Volvé a escanear cuando la promoción esté habilitada.`,
        statusLabel: "Pendiente",
        statusKind: "upcoming",
      };
    }
    return {
      statusBadge: "Promoción finalizada",
      pageTitle: "Estado del ticket",
      pageSubtitle:
        "Verificamos tu cupón en el sistema central de promociones.",
      alertTitle: "Este voucher ya no es canjeable",
      alertBody: "¡Esta promoción ya finalizó! Te invitamos a descubrir las nuevas oportunidades disponibles.",
      statusLabel: "Vencido",
      statusKind: "expired",
    };
  }

  if (error.code === "PRIZE_NO_STOCK") {
    return {
      statusBadge: "Sin stock",
      pageTitle: "Estado del ticket",
      pageSubtitle:
        "Verificamos tu cupón en el sistema central de promociones.",
      alertTitle: "Este voucher no puede canjearse ahora",
      alertBody: "¡Los premios de esta promoción se agotaron! Gracias por tu interés. Te invitamos a conocer otras propuestas.",
      statusLabel: "Agotado",
      statusKind: "unavailable",
    };
  }

  return {
    statusBadge: "No disponible",
    pageTitle: "Estado del ticket",
    pageSubtitle:
      "Verificamos tu cupón en el sistema central de promociones.",
    alertTitle: "Este voucher no es canjeable",
    alertBody:
      error.mensajeUsuario?.trim() ||
      `La promoción «${promo}» no está disponible para canjear en este totem.`,
    statusLabel: "No disponible",
    statusKind: "unavailable",
  };
}
