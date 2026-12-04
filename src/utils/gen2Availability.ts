import { FEATURE_FLAGS } from "../config/featureFlags";
import { getBaseDomainConfig } from "./domainInfo";

/** Ticketera Gen2/TITO habilitada para Pilar, Zárate y Salta/NCA. */
const GEN2_TICKET_PRINT_DOMAIN_NAMES = new Set([
  "oasispilar",
  "oasiszarate",
  "nuevocasinoalberdi",
  "nca",
]);

export function isGen2TicketPrintingEnabledForSite(): boolean {
  if (!FEATURE_FLAGS.gen2TicketPrinting) return false;
  return GEN2_TICKET_PRINT_DOMAIN_NAMES.has(getBaseDomainConfig().domainName);
}

/** IDs de premio ticket que disparan Gen2 en esta sucursal. */
export function ticketPrizeIdsForGen2(ticketPrizeIds: number[]): number[] {
  if (!isGen2TicketPrintingEnabledForSite()) return [];
  return ticketPrizeIds;
}
