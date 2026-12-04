import { isQrTicketScanEnabled } from "../config/featureFlags";
import { isValidDni, normalizeDniScanSeparators, parseDniScan } from "./dniParser";

export type ScanCodeType = "DNI" | "QR_WEB" | "QR_LOCAL" | "QR_TICKET" | "UNKNOWN";
export type RecognizedScan = { type: ScanCodeType; code: string };

export const SCAN_CODE_LABELS: Record<ScanCodeType, string> = {
  DNI: "DNI",
  QR_WEB: "QR web",
  QR_LOCAL: "QR local",
  QR_TICKET: "QR de ticket",
  UNKNOWN: "Código no reconocido",
};

/** Totem: QR/DNI con formato inválido (sin mostrar payload crudo). */
export const INVALID_SCAN_USER_MESSAGE =
  "¡No logramos leer el código! Probá escanear nuevamente tu DNI o QR. Si necesitás ayuda, acercate a nuestro equipo.";

export type QrLocalParts = { campaignCode: string; prizeId: number };

/** `{10 alfanum},{id_premio numérico}` — el id puede ser corto en campañas antiguas (ej. 976). */
const QR_LOCAL_PATTERN = /^([a-z0-9]{10}),(\d{1,10})$/i;

export function parseQrLocalCode(raw: string): QrLocalParts | null {
  const code = raw.trim();
  const match = QR_LOCAL_PATTERN.exec(code);
  if (!match) return null;
  const prizeId = Number.parseInt(match[2], 10);
  if (!Number.isSafeInteger(prizeId) || prizeId <= 0) return null;
  return { campaignCode: match[1].toLowerCase(), prizeId };
}

export function isQrLocalScanCode(raw: string): boolean {
  return parseQrLocalCode(raw) !== null;
}

export function classifyScanCode(raw: string): RecognizedScan {
  const code = raw.trim();
  if (/^\d{7,8}$/.test(code)) return { type: "DNI", code };
  // Match the entire code before invoking the legacy DNI parser: a QR may contain eight digits.
  if (isQrLocalScanCode(code)) return { type: "QR_LOCAL", code };
  if (/^[a-z0-9]{10}$/i.test(code)) return { type: "QR_WEB", code };
  if (isQrTicketScanEnabled() && /^[a-z0-9]{14}$/i.test(code)) {
    return { type: "QR_TICKET", code };
  }
  const structuredFieldCount = normalizeDniScanSeparators(code)
    .split("@")
    .map((p) => p.trim())
    .filter(Boolean).length;
  if (structuredFieldCount >= 5) {
    const document = parseDniScan(code);
    if (document && isValidDni(document.dni)) return { type: "DNI", code };
  }
  return { type: "UNKNOWN", code };
}
