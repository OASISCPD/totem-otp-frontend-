import type { Conversion } from "../hooks/useCampaignData";

export const OPERATIONAL_START_HOUR = 7;

export interface OperationalWindow {
  start: Date;
  end: Date;
}

/** Ventana operativa 07:00 → 07:00 del día siguiente (misma lógica que el backend). */
export function getOperationalWindow(now: Date = new Date()): OperationalWindow {
  const start = new Date(now);
  const currentHour = now.getHours();

  if (currentHour < OPERATIONAL_START_HOUR) {
    start.setDate(start.getDate() - 1);
  }

  start.setHours(OPERATIONAL_START_HOUR, 0, 0, 0);

  const end = new Date(start);
  end.setDate(end.getDate() + 1);

  return { start, end };
}

function getOperationalWindowForTimestamp(timestampMs: number): OperationalWindow {
  return getOperationalWindow(new Date(timestampMs));
}

function isTimestampInWindow(
  timestampMs: number,
  window: OperationalWindow,
): boolean {
  return (
    timestampMs >= window.start.getTime() && timestampMs < window.end.getTime()
  );
}

function normalizeText(value: string): string {
  return String(value || "")
    .toLocaleLowerCase("es-AR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export function findLatestConversionForCampaign(
  conversions: Conversion[],
  campaignTitle: string,
): Conversion | null {
  const normalizedTitle = normalizeText(campaignTitle);
  return (
    conversions.find(
      (conv) => normalizeText(conv.nombre_campana) === normalizedTitle,
    ) ?? null
  );
}

/** Próximo horario habilitado: 07:00 posterior a la conversión. */
export function getParticipationAvailableAt(
  conversionDate: string,
): number | null {
  const conversionAt = new Date(conversionDate).getTime();
  if (Number.isNaN(conversionAt)) return null;

  const { end } = getOperationalWindowForTimestamp(conversionAt);
  return end.getTime();
}

export function isCampaignInParticipationCooldown(
  conversions: Conversion[],
  campaignTitle: string,
  nowMs: number = Date.now(),
): boolean {
  const lastConversion = findLatestConversionForCampaign(
    conversions,
    campaignTitle,
  );
  if (!lastConversion) return false;

  const conversionAt = new Date(lastConversion.fecha_conversion).getTime();
  if (Number.isNaN(conversionAt)) return false;

  const currentWindow = getOperationalWindow(new Date(nowMs));
  return isTimestampInWindow(conversionAt, currentWindow);
}

export function getParticipationResetLabel(
  conversions: Conversion[],
  campaignTitle: string,
  nowMs: number = Date.now(),
): string | null {
  const lastConversion = findLatestConversionForCampaign(
    conversions,
    campaignTitle,
  );
  if (!lastConversion) return null;

  const availableAt = getParticipationAvailableAt(
    lastConversion.fecha_conversion,
  );
  if (availableAt === null || availableAt <= nowMs) return null;

  const resetDate = new Date(availableAt);
  const nowDate = new Date(nowMs);

  const sameDay = resetDate.toDateString() === nowDate.toDateString();
  const timeLabel = resetDate.toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  if (sameDay) {
    return `Disponible hoy a las ${timeLabel}`;
  }
  return `Disponible mañana a las ${timeLabel}`;
}

export type ParticipationBlockReason =
  | "none"
  | "no_stock"
  | "already_participated"
  | "cooldown";

export function getParticipationBlockReason(
  campaign: {
    title: string;
    participated?: boolean;
    prizeCount?: number;
    reusable?: boolean;
  },
  conversions: Conversion[],
  nowMs: number = Date.now(),
): ParticipationBlockReason {
  if ((campaign.prizeCount ?? 0) <= 0) return "no_stock";
  if (campaign.reusable === false && Boolean(campaign.participated)) {
    return "already_participated";
  }
  if (
    campaign.reusable !== false &&
    isCampaignInParticipationCooldown(conversions, campaign.title, nowMs)
  ) {
    return "cooldown";
  }
  return "none";
}

export function isCampaignParticipationBlocked(
  campaign: {
    title: string;
    participated?: boolean;
    prizeCount?: number;
    reusable?: boolean;
  },
  conversions: Conversion[],
  nowMs: number = Date.now(),
): boolean {
  return getParticipationBlockReason(campaign, conversions, nowMs) !== "none";
}

export function resolveEffectiveParticipationCampaign(
  campaign: {
    title: string;
    participated?: boolean;
    prizeCount?: number;
    reusable?: boolean;
  },
  linkedEvent?: {
    prizeCount?: number;
    participated?: boolean;
    title?: string;
  } | null,
) {
  const linkedPrizeCount = Number(linkedEvent?.prizeCount ?? 0);
  const campaignPrizeCount = Number(campaign.prizeCount ?? 0);

  return {
    ...campaign,
    prizeCount: Math.max(campaignPrizeCount, linkedPrizeCount),
    participated: Boolean(campaign.participated || linkedEvent?.participated),
  };
}
