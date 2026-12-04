import { API_V1_URL } from "../config/api";
import { getAuthHeaders } from "../utils/authSession";
import {
  getDomainInfo,
  getBaseDomainTotemConfig,
  isTotemRegistryApiEnabledForSite,
} from "../utils/domainInfo";
import {
  applyTotemSession,
  saveTotemMatchLog,
} from "../utils/totemSession";

export interface TotemRecord {
  id: number;
  codigo: string;
  external_id?: string | number | null;
  nombre?: string | null;
  sucursal?: string | null;
  direccion?: string | null;
  estado?: string | null;
  tipo_totem?: string | null;
}

export interface TotemMatchResult {
  matched: boolean;
  totem: TotemRecord | null;
  userId: string;
  domainSucursal: string;
  reason: string;
}

function normalizeMatchValue(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toUpperCase();
}

function logTotemMatch(payload: Record<string, unknown>): void {
  console.log("[totem-match]", payload);
  saveTotemMatchLog(payload);
}

export function matchTotemForSession(
  totems: TotemRecord[],
  userId: number | string | null | undefined,
  domainSucursal: string,
): TotemMatchResult {
  const normalizedUserId = normalizeMatchValue(userId);
  const normalizedDomain = normalizeMatchValue(domainSucursal);

  logTotemMatch({
    step: "start",
    userId: normalizedUserId,
    domainSucursal: normalizedDomain,
    totalTotems: totems.length,
    totemsPreview: totems.map((totem) => ({
      id: totem.id,
      codigo: totem.codigo,
      external_id: totem.external_id,
      sucursal: totem.sucursal,
    })),
  });

  if (!normalizedUserId) {
    const result: TotemMatchResult = {
      matched: false,
      totem: null,
      userId: normalizedUserId,
      domainSucursal: normalizedDomain,
      reason: "missing_user_id",
    };
    logTotemMatch({ step: "failed", ...result });
    return result;
  }

  const byExternalId = totems.filter(
    (totem) => normalizeMatchValue(totem.external_id) === normalizedUserId,
  );

  logTotemMatch({
    step: "filter_external_id",
    matches: byExternalId.map((totem) => ({
      id: totem.id,
      codigo: totem.codigo,
      external_id: totem.external_id,
      sucursal: totem.sucursal,
    })),
  });

  const byExternalIdAndDomain = byExternalId.filter(
    (totem) => normalizeMatchValue(totem.sucursal) === normalizedDomain,
  );

  logTotemMatch({
    step: "filter_external_id_and_domain",
    matches: byExternalIdAndDomain.map((totem) => ({
      id: totem.id,
      codigo: totem.codigo,
      external_id: totem.external_id,
      sucursal: totem.sucursal,
    })),
  });

  let selectedTotem: TotemRecord | null = null;
  let reason = "not_found";

  if (byExternalIdAndDomain.length === 1) {
    selectedTotem = byExternalIdAndDomain[0];
    reason = "external_id_and_domain";
  } else if (byExternalIdAndDomain.length > 1) {
    selectedTotem = byExternalIdAndDomain[0];
    reason = "external_id_and_domain_multiple_using_first";
  } else if (byExternalId.length === 1) {
    selectedTotem = byExternalId[0];
    reason = "external_id_only_domain_mismatch";
  } else if (byExternalId.length > 1) {
    selectedTotem = byExternalId[0];
    reason = "external_id_multiple_using_first";
  }

  const result: TotemMatchResult = {
    matched: Boolean(selectedTotem),
    totem: selectedTotem,
    userId: normalizedUserId,
    domainSucursal: normalizedDomain,
    reason,
  };

  logTotemMatch({
    step: selectedTotem ? "matched" : "failed",
    reason,
    selectedTotem: selectedTotem
      ? {
          id: selectedTotem.id,
          codigo: selectedTotem.codigo,
          external_id: selectedTotem.external_id,
          sucursal: selectedTotem.sucursal,
        }
      : null,
    resolvedTerminalId: selectedTotem?.codigo ?? null,
    resolvedTotemId: selectedTotem?.id ?? null,
  });

  return result;
}

export async function fetchAndMatchTotem(
  userId: number | string | null | undefined,
  domainSucursal?: string,
): Promise<TotemMatchResult> {
  const resolvedDomain = domainSucursal ?? getDomainInfo().domain;

  if (!isTotemRegistryApiEnabledForSite()) {
    const result: TotemMatchResult = {
      matched: false,
      totem: null,
      userId: normalizeMatchValue(userId),
      domainSucursal: normalizeMatchValue(resolvedDomain),
      reason: "totem_api_disabled_for_site",
    };
    logTotemMatch({ step: "fetch_skipped", ...result });
    return result;
  }

  logTotemMatch({
    step: "fetch_start",
    endpoint: `${API_V1_URL}/totem`,
    userId: normalizeMatchValue(userId),
    domainSucursal: normalizeMatchValue(resolvedDomain),
  });

  const response = await fetch(`${API_V1_URL}/totem`, {
    headers: {
      Accept: "application/json",
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    const rawBody = await response.text();
    const result: TotemMatchResult = {
      matched: false,
      totem: null,
      userId: normalizeMatchValue(userId),
      domainSucursal: normalizeMatchValue(resolvedDomain),
      reason: "totem_request_failed",
    };
    logTotemMatch({ step: "fetch_failed", status: response.status, message: rawBody });
    return result;
  }

  const rawBody = await response.text();
  let data: { ok?: boolean; totems?: TotemRecord[]; message?: string } = {};

  try {
    data = rawBody ? JSON.parse(rawBody) : {};
  } catch {
    const result: TotemMatchResult = {
      matched: false,
      totem: null,
      userId: normalizeMatchValue(userId),
      domainSucursal: normalizeMatchValue(resolvedDomain),
      reason: "invalid_totem_response",
    };
    logTotemMatch({ step: "fetch_failed", status: response.status, rawBody });
    return result;
  }

  if (!data.ok || !Array.isArray(data.totems)) {
    const result: TotemMatchResult = {
      matched: false,
      totem: null,
      userId: normalizeMatchValue(userId),
      domainSucursal: normalizeMatchValue(resolvedDomain),
      reason: "totem_request_failed",
    };
    logTotemMatch({
      step: "fetch_failed",
      status: response.status,
      message: data.message ?? rawBody,
    });
    return result;
  }

  logTotemMatch({
    step: "fetch_success",
    status: response.status,
    totemsCount: data.totems.length,
  });

  return matchTotemForSession(data.totems, userId, resolvedDomain);
}

export async function resolveTotemSession(
  userId: number | string | null | undefined,
): Promise<TotemMatchResult> {
  const baseDomainInfo = getDomainInfo();

  if (!isTotemRegistryApiEnabledForSite()) {
    const fallback = getBaseDomainTotemConfig();
    const result: TotemMatchResult = {
      matched: false,
      totem: null,
      userId: normalizeMatchValue(userId),
      domainSucursal: normalizeMatchValue(baseDomainInfo.domain),
      reason: "totem_api_disabled_for_site",
    };
    logTotemMatch({
      step: "session_fallback",
      reason: result.reason,
      fallbackTerminalId: fallback.terminalId,
      fallbackTotemId: fallback.totemId,
      domainName: baseDomainInfo.domainName,
      domainSucursal: baseDomainInfo.domain,
    });
    return result;
  }

  const result = await fetchAndMatchTotem(userId, baseDomainInfo.domain);

  if (result.matched && result.totem) {
    applyTotemSession(result.totem);
    logTotemMatch({
      step: "session_applied",
      terminalId: result.totem.codigo,
      totemId: result.totem.id,
      domainName: baseDomainInfo.domainName,
      domainSucursal: baseDomainInfo.domain,
    });
  } else {
    const fallback = getBaseDomainTotemConfig();
    logTotemMatch({
      step: "session_fallback",
      reason: result.reason,
      fallbackTerminalId: fallback.terminalId,
      fallbackTotemId: fallback.totemId,
      domainName: baseDomainInfo.domainName,
      domainSucursal: baseDomainInfo.domain,
    });
  }

  return result;
}
