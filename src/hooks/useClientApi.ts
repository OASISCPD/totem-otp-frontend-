import { useCallback, useRef, useEffect } from "react";
import { API_V1_URL } from "../config/api";
import { getAuthHeaders } from "../utils/authSession";
import { getDomainInfo, isNosisApiEnabledForSite } from "../utils/domainInfo";
import { isVipBalanceApiEnabledForSite } from "../utils/vipAvailability";

export interface ClientData {
  dni: string;
  firstName: string;
  lastName: string;
  gender: string;
  birthDate: string;
  nosisBirthDate?: string;
  dataSource?: "backend" | "nosis";
  conversionsCount?: number;
  provincia?: string;
  localidad?: string;
  direccion?: string;
  phone: string;
  email: string;
}

export interface VoucherData {
  id_conversion: number;
  id_voucher: number;
  qr_voucher: string;
  estado_voucher: string;
  fecha_creacion: string;
  fecha_canje: string | null;
  fecha_desde: string;
  fecha_hasta: string;
  descripcion_premio: string;
  cantidad: number;
  doble_canje: number;
  n_documento: string;
  apellido: string;
  nombre: string;
}

async function parseApiResponse<T = Record<string, unknown>>(
  response: Response,
): Promise<{ data: T; rawText: string }> {
  const rawText = await response.text();

  if (!rawText) {
    return { data: {} as T, rawText: "" };
  }

  try {
    return { data: JSON.parse(rawText) as T, rawText };
  } catch {
    return { data: {} as T, rawText };
  }
}

function normalizeClientPayload(
  payload: Record<string, unknown> | undefined,
): Record<string, unknown> | null {
  if (!payload) return null;

  const candidate = payload.client ?? payload.cliente ?? payload.data ?? null;

  if (Array.isArray(candidate)) {
    return (candidate[0] as Record<string, unknown> | undefined) ?? null;
  }

  if (candidate && typeof candidate === "object") {
    return candidate as Record<string, unknown>;
  }

  return null;
}

function buildNosisDatosUrl(dni: string): string {
  const params = new URLSearchParams({ dni });
  const { domain } = getDomainInfo();
  if (domain === "ZARATE") {
    params.set("sucursal", "zarate");
  }
  return `${API_V1_URL}/nosis/datos-nosis?${params.toString()}`;
}

async function fetchNosisData(dni: string): Promise<ClientData | null> {
  try {
    const response = await fetch(buildNosisDatosUrl(dni), {
      headers: {
        Accept: "application/json",
        ...getAuthHeaders(),
      },
    });

    const { data } = await parseApiResponse<{
      ok?: boolean;
      data?: Record<string, string>;
      message?: string;
    }>(response);

    if (response.status === 200 && data.ok && data.data) {
      const nosis = data.data;
      return {
        dni: nosis.VI_DNI || dni,
        firstName: nosis.VI_Nombre || "",
        lastName: nosis.VI_Apellido || "",
        gender: nosis.VI_Sexo || "",
        birthDate: nosis.VI_FecNacimiento || "",
        nosisBirthDate: nosis.VI_FecNacimiento || "",
        dataSource: "nosis",
        provincia: nosis.VI_DomAF_Prov || "",
        localidad: nosis.VI_DomAF_Loc || "",
        direccion:
          `${nosis.VI_DomAF_Calle || ""} ${nosis.VI_DomAF_Nro || ""}`.trim(),
        phone: "",
        email: "",
      };
    }
    return null;
  } catch (error) {
    console.error("Error al obtener datos de Nosis:", error);
    return null;
  }
}

export interface VipBalanceData {
  level: string;           // categoria from backend (DIAMOND, GOLD, etc.)
  points: number;          // puntos_disponibles
  periodPoints: number;    // puntos del período actual
  numeroSocio?: number;
  categoria?: string;      // categoría cruda tal cual viene del backend
  clienteAccionDiaria?: number;
  dni?: string;
  balanceData?: Record<string, unknown>; // balance_data crudo para VipClubScreen
  isMember?: boolean;      // false cuando el backend responde NOT_VIP_MEMBER
  [key: string]: unknown;
}

export function useClientApi(onError: (message: string) => void) {
  const onErrorRef = useRef(onError);
  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  const fetchClientByDni = useCallback(
    async (
      dni: string,
      options?: { strictNotFound?: boolean },
    ): Promise<ClientData | null> => {
      const strictNotFound = options?.strictNotFound ?? true;
      try {
        console.log("[useClientApi] Requesting client by DNI:", {
          dni,
          strictNotFound,
          endpoint: `${API_V1_URL}/client/${dni}`,
        });
        const response = await fetch(`${API_V1_URL}/client/${dni}`, {
          headers: {
            Accept: "application/json",
            ...getAuthHeaders(),
          },
        });

        const { data, rawText } = await parseApiResponse<{
          ok?: boolean;
          message?: string;
          client?: Record<string, unknown>;
          cliente?: Record<string, unknown>;
          data?: Record<string, unknown> | Record<string, unknown>[];
        }>(response);

        const client = normalizeClientPayload(data);

        if (response.status === 200 && data.ok && client) {
          const conversionsCount = Number(
            client.conversiones ??
              client.cantidad_conversiones ??
              client.total_conversiones ??
              0,
          );

          return {
            dni: String(client.n_documento ?? dni),
            firstName: String(client.nombre ?? ""),
            lastName: String(client.apellido ?? ""),
            gender: String(client.genero ?? client.gender ?? ""),
            birthDate: client.fecha_nacimiento
              ? String(client.fecha_nacimiento).split("T")[0]
              : "",
            dataSource: "backend",
            phone: String(client.celular ?? ""),
            email: String(client.mail ?? ""),
            provincia: String(client.provincia ?? ""),
            localidad: String(client.localidad ?? ""),
            direccion: String(client.direccion ?? ""),
            conversionsCount: Number.isFinite(conversionsCount)
              ? conversionsCount
              : 0,
          };
        }

        if (response.status === 404) {
          if (isNosisApiEnabledForSite()) {
            console.log("Cliente no encontrado localmente, buscando en Nosis...");
            const nosisUser = await fetchNosisData(dni);
            if (nosisUser) return nosisUser;
          } else {
            console.log("Cliente no encontrado localmente, saltando Nosis para Salta...");
          }

          if (strictNotFound) {
            onErrorRef.current(
              "No se encontraron datos para el DNI proporcionado",
            );
          }
          return null;
        }

        if (!data.ok && rawText && !data.message) {
          console.error("Respuesta no JSON al obtener cliente:", rawText.slice(0, 180));
        }

        onErrorRef.current(data.message || "Error al obtener cliente");
        return null;
      } catch (error) {
        console.error("Error al obtener cliente:", error);
        onErrorRef.current("Error de conexión con el servidor");
        return null;
      }
    },
    [],
  );

  const fetchVipBalance = useCallback(
    async (dni: string, options?: { includeNonMember?: boolean }): Promise<VipBalanceData | null> => {
      if (!isVipBalanceApiEnabledForSite()) {
        return null;
      }

      try {
        const response = await fetch(`${API_V1_URL}/vip/balance/${dni}`, {
          headers: { Accept: "application/json", ...getAuthHeaders() },
        });

        const buildNonMemberData = (raw: Record<string, unknown>): VipBalanceData => ({
          level: "",
          points: 0,
          periodPoints: 0,
          numeroSocio: raw.numero_socio as number | undefined,
          categoria: String(raw.categoria ?? "").trim(),
          clienteAccionDiaria: Number(raw.cliente_accion_diaria ?? 0),
          dni: String(raw.dni ?? dni).trim(),
          balanceData: raw.balance_data as Record<string, unknown> | undefined,
          isMember: false,
        });

        if (!response.ok) {
          // Deliberately handle the error payload: non-member DNIs may still
          // return categoria/numero_socio data on a non-2xx response.
          const rawText = await response.text();
          let raw: Record<string, unknown>;
          try {
            raw = JSON.parse(rawText) as Record<string, unknown>;
          } catch {
            return null;
          }
          if (raw.code === "NOT_VIP_MEMBER" && options?.includeNonMember) {
            return buildNonMemberData(raw);
          }
          return null;
        }

        // Parse as text first — avoids crashing when server returns HTML on error
        const rawText = await response.text();
        let raw: Record<string, unknown>;
        try {
          raw = JSON.parse(rawText) as Record<string, unknown>;
        } catch {
          console.warn("[vip-balance] non-JSON response:", rawText.slice(0, 100));
          return null;
        }

        // NOT_VIP_MEMBER → not a VIP, no card (unless explicitly requested)
        if (raw.code === "NOT_VIP_MEMBER") {
          if (options?.includeNonMember) return buildNonMemberData(raw);
          return null;
        }

        const toNum = (v: unknown): number => {
          const n = Number(v);
          return Number.isFinite(n) ? n : 0;
        };

        // --- Parse balance_data exactly like VipClubScreen buildBalanceSummary ---
        type Period = { tipo_cuenta?: string; puntos_disponibles?: unknown; puntos_acumulados?: unknown };
        type Socio  = { resumen?: { puntos?: { puntos_disponibles?: unknown; puntos_acumulados?: unknown } }; periodos?: Period[] };
        const balanceData = raw.balance_data as {
          getBalanceDeCuenta?: { sociosDatos?: Record<string, Socio> };
        } | undefined;
        const sociosDatos = balanceData?.getBalanceDeCuenta?.sociosDatos;

        let points = 0;
        let periodPoints = 0;

        if (sociosDatos) {
          const entries = Object.values(sociosDatos);

          // 1. Try resumen.puntos
          for (const socio of entries) {
            const r = socio?.resumen?.puntos;
            if (r && (r.puntos_disponibles != null || r.puntos_acumulados != null)) {
              points       = toNum(r.puntos_disponibles);
              periodPoints = toNum(r.puntos_acumulados);
              break;
            }
          }

          // 2. Fallback: period with tipo_cuenta === 'puntos'
          if (!points && !periodPoints) {
            for (const socio of entries) {
              const periods: Period[] = Array.isArray(socio?.periodos) ? socio.periodos : [];
              const p = periods.find((pp) =>
                String(pp.tipo_cuenta ?? "").trim().toLocaleLowerCase("es-AR") === "puntos"
              );
              if (p) { points = toNum(p.puntos_disponibles); periodPoints = toNum(p.puntos_acumulados); break; }
            }
          }

          // 3. Last resort: first period found
          if (!points && !periodPoints) {
            const fp = entries.flatMap((s) => (Array.isArray(s?.periodos) ? s.periodos : []))[0];
            if (fp) { points = toNum(fp.puntos_disponibles); periodPoints = toNum(fp.puntos_acumulados); }
          }
        }

        const cat = String(raw.categoria ?? "").trim().toUpperCase();
        const level = cat === "CLASIC" || cat === "CLASSIC" ? "CLASIC" : cat || "STANDARD";
        console.log("[vip-balance] resolved:", { level, points, periodPoints });
        return {
          level,
          points,
          periodPoints,
          numeroSocio: raw.numero_socio as number | undefined,
          categoria: String(raw.categoria ?? "").trim(),
          clienteAccionDiaria: Number(raw.cliente_accion_diaria ?? 0),
          dni: String(raw.dni ?? dni).trim(),
          balanceData: raw.balance_data as Record<string, unknown> | undefined,
          isMember: true,
        };
      } catch (error) {
        console.error("[vip-balance] error:", error);
        return null;
      }
    },
    []
  );

  const fetchVoucherByQR = useCallback(
    async (qr: string): Promise<VoucherData | null> => {
      try {
        const response = await fetch(
          `${API_V1_URL}/voucher/data?qr_voucher=${qr}`,
          {
            headers: {
              Accept: "application/json",
              ...getAuthHeaders(),
            },
          },
        );

        const { data, rawText } = await parseApiResponse<{
          ok?: boolean;
          message?: string;
          data?: VoucherData;
        }>(response);

        if (response.status === 200 && data.ok && data.data) {
          return data.data;
        }

        if (!data.ok && rawText && !data.message) {
          console.error("Respuesta no JSON al obtener voucher:", rawText.slice(0, 180));
        }

        if (response.status === 404) {
          onErrorRef.current(data.message || "Voucher no encontrado");
          return null;
        }

        onErrorRef.current(data.message || "Error al obtener voucher");
        return null;
      } catch (error) {
        console.error("Error al obtener voucher:", error);
        onErrorRef.current("Error de conexión con el servidor");
        return null;
      }
    },
    [],
  );

  return { fetchClientByDni, fetchVipBalance, fetchVoucherByQR };
}
