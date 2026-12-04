import { describe, expect, it } from "vitest";
import { classifyScanCode, parseQrLocalCode } from "./scanCode";

describe("clasificación del lector principal", () => {
  it("reconoce DNI completo y conserva los de siete dígitos", () => {
    expect(classifyScanCode("12345678").type).toBe("DNI");
    expect(classifyScanCode("1234567").type).toBe("DNI");
  });
  it("reconoce QR web sin extraer un DNI de sus dígitos", () => {
    for (const code of ["AB12cd3456", "AB12345678", "1234567890"]) {
      expect(classifyScanCode(code).type).toBe("QR_WEB");
    }
  });

  it("QR ticket (14 alfanum) depende de FEATURE_FLAGS.qrTicketScanEnabled", () => {
    for (const code of ["TKLTQ9G68HUTAL", "AB1234567890CD", "12345678901234"]) {
      expect(classifyScanCode(code).type).toBe("UNKNOWN");
    }
  });
  it("distingue el QR local por sus dos segmentos separados por coma", () => {
    expect(classifyScanCode("3248a656f8,1578")).toEqual({ type: "QR_LOCAL", code: "3248a656f8,1578" });
    expect(classifyScanCode("55bcacaec4,1617")).toEqual({ type: "QR_LOCAL", code: "55bcacaec4,1617" });
    expect(classifyScanCode("60e24a47eb,976")).toEqual({ type: "QR_LOCAL", code: "60e24a47eb,976" });
    expect(parseQrLocalCode("6e8a9153f4,1373")).toEqual({
      campaignCode: "6e8a9153f4",
      prizeId: 1373,
    });
    expect(parseQrLocalCode("60e24a47eb,976")).toEqual({
      campaignCode: "60e24a47eb",
      prizeId: 976,
    });
    expect(classifyScanCode("  3248a656f8,1578\r\n").type).toBe("QR_LOCAL");
    expect(classifyScanCode("3248a656f8,157").type).toBe("QR_LOCAL");
    for (const code of ["3248a656,1578", "3248a656f8;1578", "3248a656f8, 1578", "3248a656f8,0", "3248a656f8,12ab"]) {
      expect(classifyScanCode(code).type).toBe("UNKNOWN");
    }
  });
  it("normaliza espacios externos sin cambiar el código", () => {
    expect(classifyScanCode("  aB12cd3456\r\n")).toEqual({ type: "QR_WEB", code: "aB12cd3456" });
  });
  it("mantiene el reconocimiento del documento físico estructurado", () => {
    expect(classifyScanCode("00123456789@PEREZ@JUAN@M@12345678@A@01/01/1980@01/01/2020").type).toBe("DNI");
  });
  it("reconoce DNI cuando el lector USB manda [ como separador", () => {
    expect(
      classifyScanCode("00667833135[ZALAZAR[AGUSTINA[F[47748742[A[08'01'2007[28'07'2021[234").type,
    ).toBe("DNI");
  });
  it("rechaza URL, caracteres especiales y longitudes diferentes", () => {
    for (const code of ["", "https://sitio.test/AB12345678", "AB12-34567", "AB 1234567", "ABCDEFGHI", "ABCDEFGHIJK", "ABC123456789012"]) {
      expect(classifyScanCode(code).type).toBe("UNKNOWN");
    }
  });
});
