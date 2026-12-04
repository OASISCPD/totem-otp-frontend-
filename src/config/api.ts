function defaultApiBaseUrl(): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  return "http://localhost:3005";
}

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() || defaultApiBaseUrl();

export const API_V1_URL = `${API_BASE_URL}/api/v1`;
export const API_V2_URL = `${API_BASE_URL}/api/v2`;
export const SCAN_LOGS_URL =
  import.meta.env.VITE_SCAN_LOGS_URL ||
  "https://celulaproyectosdigitales.com/scan-logs";
export const SCAN_LOGS_APP_NAME =
  import.meta.env.VITE_SCAN_LOGS_APP_NAME || "Sistema-Terminal-Autoservicio";
export const SCAN_LOGS_DOMAIN_NAME =
  import.meta.env.VITE_SCAN_LOGS_DOMAIN_NAME || "";
export const SCAN_LOGS_APP_URL = import.meta.env.VITE_SCAN_LOGS_APP_URL || "";
