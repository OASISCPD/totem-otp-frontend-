export type PrizeErrorPayload = {
  code?: string;
  message?: string;
  mensaje_usuario?: string | null;
  nombre_campana?: string | null;
  descripcion_premio?: string | null;
  vigencia_desde?: string | null;
  vigencia_hasta?: string | null;
  importe_registrado?: number | null;
  razones_bloqueo?: string[] | null;
};

const OUT_OF_DATE_CODES = new Set(["CAMPAIGN_OUT_OF_DATE", "PRIZE_OUT_OF_DATE"]);

const PROMOTION_NOT_FOUND_CODES = new Set([
  "QR_NOT_FOUND",
  "CAMPAIGN_NOT_FOUND",
  "PRIZE_NOT_IN_CAMPAIGN",
]);

export class PrizeFetchError extends Error {
  readonly httpStatus?: number;
  readonly code?: string;
  readonly mensajeUsuario?: string | null;
  readonly nombreCampana?: string | null;
  readonly descripcionPremio?: string | null;
  readonly vigenciaDesde?: string | null;
  readonly vigenciaHasta?: string | null;
  readonly importeRegistrado?: number | null;
  readonly razonesBloqueo?: string[];

  constructor(
    payload: PrizeErrorPayload,
    fallbackMessage: string,
    httpStatus?: number,
  ) {
    super(payload.message?.trim() || fallbackMessage);
    this.name = "PrizeFetchError";
    this.httpStatus = httpStatus;
    this.code = payload.code;
    this.mensajeUsuario = payload.mensaje_usuario ?? null;
    this.nombreCampana = payload.nombre_campana ?? null;
    this.descripcionPremio = payload.descripcion_premio ?? null;
    this.vigenciaDesde = payload.vigencia_desde ?? null;
    this.vigenciaHasta = payload.vigencia_hasta ?? null;
    const importe = payload.importe_registrado;
    this.importeRegistrado =
      importe != null && Number.isFinite(Number(importe))
        ? Number(importe)
        : null;
    this.razonesBloqueo = Array.isArray(payload.razones_bloqueo)
      ? payload.razones_bloqueo
          .map((item) => String(item ?? "").trim())
          .filter(Boolean)
      : undefined;
  }
}

export function isPrizePromotionNotFound(error: PrizeFetchError): boolean {
  if (error.httpStatus === 404) return true;
  return Boolean(error.code && PROMOTION_NOT_FOUND_CODES.has(error.code));
}

function promotionLabel(nombreCampana: string | null | undefined): string {
  const name = nombreCampana?.trim();
  return name ? `La promoción «${name}»` : "Esta promoción";
}

function outOfDateUserMessage(error: PrizeFetchError): string {
  const fromApi = error.mensajeUsuario?.trim();
  if (/TODAV[IÍ]A/i.test(error.message)) {
    return fromApi || `${promotionLabel(error.nombreCampana)} todavía no está vigente.`;
  }
  return "¡Esta promoción ya finalizó! Te invitamos a descubrir las nuevas oportunidades disponibles.";
}

function messageForPrizeError(error: PrizeFetchError): string {
  const promo = promotionLabel(error.nombreCampana);
  const apiMessage = error.message;

  if (error.code && OUT_OF_DATE_CODES.has(error.code)) {
    return outOfDateUserMessage(error);
  }

  switch (error.code) {
    case "CAMPAIGN_INACTIVE":
    case "PRIZE_INACTIVE":
      return `${promo} ya no está vigente.`;
    case "PRIZE_NO_STOCK":
      return "¡Los premios de esta promoción se agotaron! Gracias por tu interés. Te invitamos a conocer otras propuestas.";
    case "QR_NOT_FOUND":
      return "No pudimos encontrar esta promoción. Revisá el código e intentá nuevamente. Si necesitás ayuda, estamos para ayudarte.";
    case "CAMPAIGN_BLOCKED":
    case "PRIZE_FREQUENCY":
    case "PRIZE_SEGMENTATION":
      return apiMessage || `${promo} no está disponible para tu DNI.`;
    case "CAMPAIGN_SCHEDULE":
      return `${promo} no está disponible en este horario.`;
    default:
      if (apiMessage && !/^QR NO/i.test(apiMessage)) {
        return apiMessage;
      }
      return `${promo} no está disponible.`;
  }
}

/** Texto para el modal del totem y confirmación. */
export function formatPrizeErrorForModal(error: unknown): string {
  if (!(error instanceof PrizeFetchError)) {
    return error instanceof Error
      ? error.message
      : "No pudimos cargar el premio del QR. Intentá nuevamente.";
  }

  return messageForPrizeError(error);
}

/** Errores de premio/campaña que se muestran en la pantalla de confirmación (no modal). */
export function isConfirmationModulePrizeError(
  error: unknown,
): error is PrizeFetchError {
  return error instanceof PrizeFetchError;
}

/** Etiqueta del botón rojo cuando la promoción no se puede canjear. */
export function formatPrizeErrorCtaLabel(error: unknown): string {
  if (error instanceof PrizeFetchError) {
    const detail = formatPrizeUnavailableDetail(error);
    if (detail.fromRazones && detail.lines[0]) {
      const first = detail.lines[0];
      return first.length <= 48 ? first.toUpperCase() : "PROMOCIÓN NO DISPONIBLE";
    }
  }
  return "PROMOCIÓN NO DISPONIBLE";
}

/** Texto principal en panel de premio no disponible (prioriza razones_bloqueo). */
export function formatPrizeUnavailableDetail(error: PrizeFetchError): {
  fromRazones: boolean;
  showUnavailableHeadline: boolean;
  lines: string[];
} {
  const razones = error.razonesBloqueo ?? [];
  if (razones.length > 0) {
    return { fromRazones: true, showUnavailableHeadline: false, lines: razones };
  }
  const userMsg = error.mensajeUsuario?.trim();
  const useUpdatedCopy =
    error.code === "QR_NOT_FOUND" ||
    error.code === "PRIZE_NO_STOCK" ||
    OUT_OF_DATE_CODES.has(error.code ?? "");
  if (userMsg) {
    return {
      fromRazones: false,
      showUnavailableHeadline: false,
      lines: [useUpdatedCopy ? messageForPrizeError(error) : userMsg],
    };
  }
  const fallback = messageForPrizeError(error) || "Promoción no disponible";
  return {
    fromRazones: false,
    showUnavailableHeadline: true,
    lines: [fallback],
  };
}
