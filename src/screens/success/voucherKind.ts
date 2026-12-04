import { isGen2TicketPrintingEnabledForSite } from "../../utils/gen2Availability";
import type { VoucherData } from "./SuccessScreenParts";

export function isPhysicalTitoTicket(voucher?: VoucherData | null): boolean {
  if (!isGen2TicketPrintingEnabledForSite()) return false;
  return Number(voucher?.es_ticket ?? 0) === 1;
}

export function isQrVoucherFlow(voucher?: VoucherData | null): boolean {
  if (!voucher) return false;
  if (isPhysicalTitoTicket(voucher)) return false;
  return voucher.tipo_premio !== "CASHABLE";
}
