import { describe, expect, it } from "vitest";
import { startQrMockFlow, identifyQrMockFlow, completeQrMockFlow } from "./qrMockFlow";

describe("QR mock con identificación obligatoria", () => {
  it("rechaza tipos que ya tienen flujo real en el tótem", () => {
    expect(startQrMockFlow({ type: "DNI", code: "12345678" })).toBeNull();
    expect(startQrMockFlow({ type: "UNKNOWN", code: "otro" })).toBeNull();
    expect(startQrMockFlow({ type: "QR_LOCAL", code: "3248a656f8,1578" })).toBeNull();
    expect(startQrMockFlow({ type: "QR_TICKET", code: "TKBX6DG5X6BZZB" })).toBeNull();
    expect(startQrMockFlow({ type: "QR_WEB", code: "Z2I1ZVB0NS" })).toBeNull();
  });

  it("identifica DNI y completa un flujo mock legacy", () => {
    const flow = {
      scan: { type: "QR_WEB" as const, code: "codigo-de-prueba" },
      phase: "AWAITING_DNI" as const,
      dni: "",
    };
    expect(completeQrMockFlow(flow)).toBe(flow);
    expect(identifyQrMockFlow(flow, "invalido")).toBe(flow);
    const ready = identifyQrMockFlow(flow, "12345678");
    expect(ready).toMatchObject({
      phase: "READY",
      dni: "12345678",
      scan: { type: "QR_WEB" },
    });
    const done = completeQrMockFlow(ready);
    expect(done.phase).toBe("DONE");
    expect(identifyQrMockFlow(done, "34567890")).toBe(done);
  });
});
