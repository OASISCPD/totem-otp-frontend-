import { isValidDni } from "./dniParser";
import type { RecognizedScan, ScanCodeType } from "./scanCode";

type QrType = Exclude<ScanCodeType, "DNI" | "UNKNOWN">;
export type QrMockFlow = {
  scan: { type: QrType; code: string };
  phase: "AWAITING_DNI" | "READY" | "DONE";
  dni: string;
};

export function startQrMockFlow(scan: RecognizedScan, currentDni = ""): QrMockFlow | null {
  if (
    scan.type === "DNI" ||
    scan.type === "UNKNOWN" ||
    scan.type === "QR_LOCAL" ||
    scan.type === "QR_TICKET" ||
    scan.type === "QR_WEB"
  ) {
    return null;
  }
  const dni = isValidDni(currentDni) ? currentDni.trim() : "";
  return { scan: { type: scan.type, code: scan.code }, phase: dni ? "READY" : "AWAITING_DNI", dni };
}

export function identifyQrMockFlow(flow: QrMockFlow, dni: string): QrMockFlow {
  if (flow.phase === "DONE" || !isValidDni(dni)) return flow;
  return { ...flow, phase: "READY", dni: dni.trim() };
}

export function completeQrMockFlow(flow: QrMockFlow): QrMockFlow {
  return flow.phase === "READY" && isValidDni(flow.dni) ? { ...flow, phase: "DONE" } : flow;
}
