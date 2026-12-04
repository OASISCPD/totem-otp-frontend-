const KIOSK_SESSION_ID_KEY = "kiosk_session_id";

function generateSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `sesion_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getKioskSessionId(): string | null {
  try {
    const value = localStorage.getItem(KIOSK_SESSION_ID_KEY);
    return value?.trim() || null;
  } catch {
    return null;
  }
}

/** Creates a session id on first visit and persists it in localStorage. */
export function ensureKioskSessionId(): string {
  const existing = getKioskSessionId();
  if (existing) return existing;

  const sessionId = generateSessionId();
  try {
    localStorage.setItem(KIOSK_SESSION_ID_KEY, sessionId);
  } catch {
    // no-op
  }
  return sessionId;
}

export function clearKioskSessionId(): void {
  try {
    localStorage.removeItem(KIOSK_SESSION_ID_KEY);
  } catch {
    // no-op
  }
}
