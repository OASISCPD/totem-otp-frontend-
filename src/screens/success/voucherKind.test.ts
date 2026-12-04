import { beforeEach, describe, expect, it, vi } from "vitest";
import { isGen2TicketPrintingEnabledForSite } from "../../utils/gen2Availability";
import type { VoucherData } from "./SuccessScreenParts";
import { isPhysicalTitoTicket, isQrVoucherFlow } from "./voucherKind";

vi.mock("../../utils/gen2Availability", () => ({
  isGen2TicketPrintingEnabledForSite: vi.fn(),
}));
const voucher: VoucherData = { id_conversion: 1, descripcion_premio: "Premio", nombre_campana: "Promoción", n_documento: "12345678", nombre: "Prueba", apellido: "Prueba" };
beforeEach(() =>
  vi.mocked(isGen2TicketPrintingEnabledForSite).mockReturnValue(true),
);

describe("voucher printing routes", () => {
  it("preserves classic QR vouchers", () => {
    expect(isQrVoucherFlow(voucher)).toBe(true);
    expect(isPhysicalTitoTicket(voucher)).toBe(false);
  });
  it("routes ticket prizes to TITO when enabled", () => {
    expect(isPhysicalTitoTicket({ ...voucher, es_ticket: 1 })).toBe(true);
    expect(isQrVoucherFlow({ ...voucher, es_ticket: 1 })).toBe(false);
  });
  it("respects the existing feature flag", () => {
    vi.mocked(isGen2TicketPrintingEnabledForSite).mockReturnValue(false);
    expect(isPhysicalTitoTicket({ ...voucher, es_ticket: 1 })).toBe(false);
    expect(isQrVoucherFlow({ ...voucher, es_ticket: 1 })).toBe(true);
  });
  it("keeps cashable and missing vouchers outside the QR flow", () => {
    expect(isQrVoucherFlow({ ...voucher, tipo_premio: "CASHABLE" })).toBe(false);
    expect(isQrVoucherFlow(null)).toBe(false);
    expect(isPhysicalTitoTicket(null)).toBe(false);
  });
});
