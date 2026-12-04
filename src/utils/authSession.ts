const TOKEN_STORAGE_KEY = "kiosk_auth_token";
const USERNAME_STORAGE_KEY = "kiosk_auth_user_name";

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // no-op
  }
}

export function clearAuthToken(): void {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USERNAME_STORAGE_KEY);
  } catch {
    // no-op
  }
}

export function setAuthUserName(userName: string | null | undefined): void {
  try {
    const normalized = String(userName || "").trim();
    if (!normalized) {
      localStorage.removeItem(USERNAME_STORAGE_KEY);
      return;
    }
    localStorage.setItem(USERNAME_STORAGE_KEY, normalized);
  } catch {
    // no-op
  }
}

export function getAuthHeaders(): HeadersInit {
  const token = getAuthToken();
  if (!token) return {};
  return {
    Authorization: `Bearer ${token}`,
  };
}

export function getAuthUserId(): number | null {
  const token = getAuthToken();
  if (!token) return null;

  try {
    const [, payload] = token.split(".");
    if (!payload) return null;

    const normalizedPayload = payload.replace(/-/g, "+").replace(/_/g, "/");
    const paddedPayload = normalizedPayload.padEnd(
      normalizedPayload.length + ((4 - (normalizedPayload.length % 4)) % 4),
      "=",
    );

    const decodedPayload = JSON.parse(atob(paddedPayload)) as Record<string, unknown>;
    const rawUserId =
      decodedPayload.id_usuario ??
      decodedPayload.userId ??
      decodedPayload.id ??
      decodedPayload.sub;

    const userId = Number(rawUserId);
    return Number.isFinite(userId) ? userId : null;
  } catch {
    return null;
  }
}

export function getAuthUserName(): string | null {
  try {
    const sessionUserName = String(
      localStorage.getItem(USERNAME_STORAGE_KEY) || "",
    ).trim();
    if (sessionUserName) return sessionUserName;
  } catch {
    // continue with JWT fallback
  }

  const token = getAuthToken();
  if (!token) return null;

  try {
    const [, payload] = token.split(".");
    if (!payload) return null;

    const normalizedPayload = payload.replace(/-/g, "+").replace(/_/g, "/");
    const paddedPayload = normalizedPayload.padEnd(
      normalizedPayload.length + ((4 - (normalizedPayload.length % 4)) % 4),
      "=",
    );

    const decodedPayload = JSON.parse(atob(paddedPayload)) as Record<string, unknown>;
    const userName =
      decodedPayload.nombre ??
      decodedPayload.name ??
      decodedPayload.username ??
      decodedPayload.usuario ??
      decodedPayload.usr ??
      decodedPayload.user ??
      decodedPayload.legajo;

    return String(userName || "").trim() || null;
  } catch {
    return null;
  }
}
