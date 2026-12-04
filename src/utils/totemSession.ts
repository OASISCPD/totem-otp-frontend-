const TOTEM_TERMINAL_ID_KEY = "kiosk_totem_terminal_id";
const TOTEM_ID_KEY = "kiosk_totem_id";
const TOTEM_MATCH_LOG_KEY = "kiosk_totem_match_log";

export function readTotemSessionOverrides(): {
  terminalId?: string;
  totemId?: number;
} {
  try {
    const terminalId = sessionStorage.getItem(TOTEM_TERMINAL_ID_KEY)?.trim();
    const totemIdRaw = sessionStorage.getItem(TOTEM_ID_KEY);
    const totemId = Number(totemIdRaw);

    return {
      terminalId: terminalId || undefined,
      totemId:
        Number.isFinite(totemId) && totemId > 0 ? totemId : undefined,
    };
  } catch {
    return {};
  }
}

export function getEffectiveTotemId(
  currentTotemId: number,
  fallbackTotemId: number,
): number {
  if (Number.isFinite(currentTotemId) && currentTotemId > 0) {
    return currentTotemId;
  }

  const sessionOverride = readTotemSessionOverrides().totemId;
  if (sessionOverride && sessionOverride > 0) {
    return sessionOverride;
  }

  const fallback = fallbackTotemId > 0 ? fallbackTotemId : 1;
  console.log("[totem-match] using fallback totemId for crediting:", fallback);
  return fallback;
}

export function applyTotemSession(totem: {
  id: number;
  codigo: string;
}): void {
  try {
    sessionStorage.setItem(TOTEM_TERMINAL_ID_KEY, totem.codigo);
    sessionStorage.setItem(TOTEM_ID_KEY, String(totem.id));
  } catch {
    // no-op
  }
}

export function clearTotemSession(): void {
  try {
    sessionStorage.removeItem(TOTEM_TERMINAL_ID_KEY);
    sessionStorage.removeItem(TOTEM_ID_KEY);
    sessionStorage.removeItem(TOTEM_MATCH_LOG_KEY);
  } catch {
    // no-op
  }
}

export function saveTotemMatchLog(payload: Record<string, unknown>): void {
  try {
    sessionStorage.setItem(TOTEM_MATCH_LOG_KEY, JSON.stringify(payload));
  } catch {
    // no-op
  }
}
