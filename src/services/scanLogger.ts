import {
  SCAN_LOGS_APP_NAME,
  SCAN_LOGS_APP_URL,
  SCAN_LOGS_DOMAIN_NAME,
  SCAN_LOGS_URL,
} from "../config/api";

export interface ScanLogRequest {
  rawText: string;
  userId: string;
  userName?: string | null;
  status: "SUCCESS" | "ERROR";
  errorMessage?: string | null;
  domainName?: string;
  appUrl?: string;
}

function resolveAppUrl(override?: string): string {
  if (override && override.trim()) return override.trim();
  if (SCAN_LOGS_APP_URL.trim()) return SCAN_LOGS_APP_URL.trim();
  if (typeof window !== "undefined") return window.location.href;
  return "";
}

export async function reportScanLog({
  rawText,
  userId,
  userName,
  status,
  errorMessage = null,
  domainName,
  appUrl,
}: ScanLogRequest): Promise<void> {
  const normalizedRawText = String(rawText || "").trim();
  if (!normalizedRawText) return;
  
    const normalizedUserName = String(userName || "").trim();

const payload = {
    appName: SCAN_LOGS_APP_NAME,
    domainName:
      String(domainName || "").trim() || SCAN_LOGS_DOMAIN_NAME || "UNKNOWN",
    rawText: normalizedRawText,
    userId: String(userId || "0"),
    userName: normalizedUserName || "UNKNOWN",
    status,
    errorMessage,
    appUrl: resolveAppUrl(appUrl),
  };

  try {
    const response = await fetch(SCAN_LOGS_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      keepalive: true,
    });

    if (!response.ok) {
      console.error("[scan-logs] Error registrando log:", response.status);
    }
  } catch (error) {
    console.error("[scan-logs] Error de red al registrar log:", error);
  }
}
