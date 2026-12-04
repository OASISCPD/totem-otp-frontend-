import { describe, expect, it } from "vitest";
import {
  hasTicketPrintPayload,
  normalizeTicketParaImprimir,
} from "./normalizeTicketParaImprimir";

describe("normalizeTicketParaImprimir", () => {
  it("combina ticket y ticket_info cuando ticket_para_imprimir está vacío", () => {
    const payload = normalizeTicketParaImprimir({
      ticket_para_imprimir: {},
      ticket: {
        validation_number: "002204569596620798",
        location: "API PILAR",
        address1: "Sala",
        title: "SOLO JUGABLE",
      },
      ticket_info: {
        amount: 20000,
        print_date: "2026-11-16T10:04:17-03:00",
        expiration_date: "2026-11-19T00:00:00-03:00",
        seq_num: 3,
      },
    });
    expect(hasTicketPrintPayload(payload)).toBe(true);
    expect(payload.validation_number).toBe("002204569596620798");
    expect(payload.amount).toBe(20000);
    expect(payload.vale_numero).toBe("3");
  });

  it("prefiere ticket_info.amount cuando ticket_para_imprimir trae amount 0", () => {
    const payload = normalizeTicketParaImprimir({
      ticket_para_imprimir: {
        amount: 0,
        validation_number: "008980722147214701",
        print_date: "2026-11-16T16:32:16-03:00",
        monto_en_letras: "VEINTE MIL PESOS Y CERO CENTAVOS",
      },
      ticket_info: { amount: 20000 },
    });
    expect(payload.amount).toBe(20000);
    expect(payload.monto_en_letras).toBe("VEINTE MIL PESOS Y CERO CENTAVOS");
  });
});