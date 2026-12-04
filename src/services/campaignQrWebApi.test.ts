import { describe, expect, it } from "vitest";
import {
  QR_WEB_ALREADY_CONVERTED_MESSAGE,
  validateQrAccionWebCampana,
} from "./campaignQrWebApi";

const base = {
  cantidad: 500,
  celular: "541155149656",
  costo: "4475.0000",
  cuenta_conversiones: null,
  descripcion_premio: "Ticket 10.000",
  detalle_campana: "Detalle",
  dias_antiguedad: 1,
  dias_vigencia_reclamo: 10,
  email: "test@example.com",
  estado_qr: "ACTIVO",
  fecha_desde: "2026-04-10",
  fecha_hasta: "2027-04-30",
  id_accion_web: 402232,
  id_campana: 345,
  id_premio: 726,
  monto: "10000.0000",
  nombre_apellido: "BENJAMIN DANIEL MORALES",
  nombre_campana: "BIENVENIDA CLUB OASIS $10.000",
  qr_accion_web: "Z2I1ZVB0NS",
};

describe("validateQrAccionWebCampana", () => {
  it("acepta un QR activo sin conversiones", () => {
    expect(validateQrAccionWebCampana(base)).toBeNull();
  });
  it("rechaza QR ya canjeado", () => {
    expect(
      validateQrAccionWebCampana({ ...base, cuenta_conversiones: 1 }),
    ).toBe(QR_WEB_ALREADY_CONVERTED_MESSAGE);
  });
  it("rechaza QR vencido", () => {
    expect(
      validateQrAccionWebCampana({
        ...base,
        dias_antiguedad: 11,
        estado_qr: "VENCIDO",
      }),
    ).toMatch(/vencido|plazo/i);
  });
});
