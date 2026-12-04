import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { API_V1_URL, API_V2_URL } from "../config/api";
import {
  useClientApi,
  type ClientData,
  type VoucherData,
  type VipBalanceData,
} from "./useClientApi";
import {
  useInactivityCountdown,
  type InactivityTimeoutMetrics,
} from "./useInactivityCountdown";
import { useScanner } from "./useScanner";
import {
  classifyScanCode,
  parseQrLocalCode,
  type QrLocalParts,
  INVALID_SCAN_USER_MESSAGE,
  type RecognizedScan,
} from "../utils/scanCode";
import {
  fetchCampanaByQrAccionWeb,
  isQrWebAlreadyConvertedError,
  mapQrWebCampanaToPrizeResponse,
  QR_WEB_ALREADY_CONVERTED_MESSAGE,
} from "../services/campaignQrWebApi";
import { fetchShowsTicketByQr } from "../services/showsTicketApi";
import type { QrTicketCheckInViewModel } from "../screens/QrTicketCheckInScreen";
import { startQrMockFlow, identifyQrMockFlow, completeQrMockFlow, type QrMockFlow } from "../utils/qrMockFlow";
import type { Campaign } from "./useCampaignData";
import { fetchPrizesByCampaignId, type CheckInEvent } from "./useEventData";
import {
  extractDniFromScan,
  isValidDni,
  logDniScanDiagnostics,
  parseDniScan,
  type DniData,
} from "../utils/dniParser";
import { verifyMinimumAge } from "../utils/ageVerification";
import { ticketPrizeIdsForGen2 } from "../utils/gen2Availability";
import { isVipBalanceApiEnabledForSite } from "../utils/vipAvailability";
import {
  clearAuthToken,
  getAuthHeaders,
  getAuthToken,
  getAuthUserId,
  getAuthUserName,
  setAuthUserName,
  setAuthToken,
} from "../utils/authSession";
import { clearKioskSessionId } from "../utils/kioskSession";
import { trackEvent } from "../utils/analytics";
import { getDomainInfo, isNosisApiEnabledForSite } from "../utils/domainInfo";
import { clearTotemSession } from "../utils/totemSession";
import { resolveTotemSession } from "../services/totemMatcher";
import { reportScanLog } from "../services/scanLogger";
import {
  ensureGen2PrinterConnected,
  getGen2ConnectionErrorMessage,
  getGen2Printer,
} from "../services/gen2Printer";
import {
  disconnectAfterGen2Flow,
  mergeTicketDisplayIntoVoucher,
  printVoucherTicket,
  type Gen2TicketFlowResult,
} from "../services/gen2TicketFlow";
import type { TitoTicketDisplayFields } from "../services/titoTicketDisplay";

function finalizeGen2PrintAfterConversion(
  printResult: Gen2TicketFlowResult,
  setNotice: (message: string) => void,
): boolean {
  if (printResult.ok) return true;
  if (printResult.outcome === "rolled_back") {
    setNotice(printResult.message);
    return false;
  }
  throw new Error(printResult.message || "La impresora no confirmó el ticket.");
}

export interface CreatedVoucher extends Partial<TitoTicketDisplayFields> {
  /** Voucher QR con impresión por ventana del SO (es_ticket = 0). */
  tipo_premio?: "CASHABLE";
  /** 1 = ticket TITO ya impreso en Gen2; 0 = voucher con QR. */
  es_ticket?: number;
  importe?: number;
  moneda?: "ARS";
  es_mock?: boolean;
  id_conversion: number;
  qr_voucher?: string;
  descripcion_premio: string;
  nombre_campana: string;
  n_documento: string;
  nombre: string;
  apellido: string;
}

export type AppState =
  | "LOGIN"
  | "HOME"
  | "VIP_CLUB"
  | "FIDELITY_PROMO"
  | "CAMPAIGNS_AVAILABILITY"
  | "CAMPAIGNS_V2"
  | "QR_MOCK_FLOW"
  | "QR_TICKET_CHECKIN"
  | "RAFFLE_SELECTION"
  | "CHECKIN_SELECTION"
  | "CONFIRMATION"
  | "SUCCESS_ENROLLMENT"
  | "SUCCESS_CHECKIN"
  | "VOUCHER_INFO"
  | "GOODBYE";

export interface SelectedRaffle {
  source?: "cashable";
  id: string;
  title: string;
  associatedCampaignId?: number | null;
  fromQrLocal?: boolean;
  qrLocalPrize?: { campaignCode: string; prizeId: number };
  /** QR local leído antes del DNI: pantalla de confirmación pide documento. */
  awaitingParticipantDni?: boolean;
  fromQrWeb?: boolean;
  apiVersion?: "v2";
  qrAccionWebCode?: string;
  qrWebMeta?: {
    id_accion_web: number;
    qr_accion_web: string;
    id_premio: number;
  };
  webBeneficiaryName?: string;
}
type FlowKind = "raffle" | "checkin";

const INACTIVITY_LIMIT = 15000;
const VIP_CLUB_INACTIVITY_LIMIT = 25000;
const FLOW_DEBUG_PREFIX = "[kiosk-flow]";
const INACTIVITY_LINGER_MS = 4600;
const SESSION_CONFIRM_TIMEOUT_MS = 7000;
const SESSION_CONFIRM_TIMEOUT_SECONDS = SESSION_CONFIRM_TIMEOUT_MS / 1000;
const SECRET_LOGOUT_WORD = "SALIR";

function debugFlow(event: string, details?: Record<string, unknown>) {
  if (!import.meta.env.DEV) return;
  console.debug(`${FLOW_DEBUG_PREFIX} ${event}`, details ?? {});
}

function isBlank(value: string | null | undefined): boolean {
  return String(value ?? "").trim().length === 0;
}

function msToSeconds(valueMs: number): number {
  return Math.round((Math.max(0, valueMs) / 1000) * 100) / 100;
}

function buildProvisionalClientFromScan(
  parsedScan: DniData | null,
  extractedDni: string,
): ClientData {
  return {
    dni: extractedDni,
    firstName: parsedScan?.firstName || "",
    lastName: parsedScan?.lastName || "",
    gender: parsedScan?.gender || "",
    birthDate: parsedScan?.birthDate || "",
    provincia: "",
    localidad: "",
    direccion: "",
    phone: "",
    email: "",
  };
}

function mergeNosisWithScanData(
  client: ClientData,
  parsedScan: ReturnType<typeof parseDniScan> | null,
  extractedDni: string,
): ClientData {
  if (client.dataSource !== "nosis") return client;

  return {
    ...client,
    dni: isBlank(client.dni) ? parsedScan?.dni || extractedDni : client.dni,
    firstName: isBlank(client.firstName)
      ? parsedScan?.firstName || ""
      : client.firstName,
    lastName: isBlank(client.lastName)
      ? parsedScan?.lastName || ""
      : client.lastName,
    gender: isBlank(client.gender) ? parsedScan?.gender || "" : client.gender,
    birthDate: isBlank(client.birthDate)
      ? parsedScan?.birthDate || ""
      : client.birthDate,
    nosisBirthDate: isBlank(client.nosisBirthDate)
      ? parsedScan?.birthDate || ""
      : client.nosisBirthDate,
  };
}

function getClientBirthDateForAge(client: ClientData | null): string | undefined {
  // Las conversiones antiguas guardan esta fecha cuando falta el nacimiento.
  if (client?.dataSource === "backend" && client.birthDate === "2000-01-01") {
    return undefined;
  }
  return client?.birthDate;
}

function normalizeVipBalanceForHome(
  balance: VipBalanceData | null,
): VipBalanceData | null {
  if (!balance) return null;
  if (balance.isMember === false) return null;
  if (!String(balance.level ?? "").trim()) return null;
  return balance;
}

export function useKioskController() {
  const [domainInfo, setDomainInfo] = useState(() => getDomainInfo());
  const initialToken = getAuthToken();
  const [currentScreen, setCurrentScreen] = useState<AppState>(
    "HOME",
  );
  // Demo deployment: bypass the kiosk login and open directly at the home screen.
  const [isAuthenticated, setIsAuthenticated] = useState(true);
  const [selectedRaffle, setSelectedRaffle] = useState<SelectedRaffle | null>(
    null,
  );
  const [createdVoucher, setCreatedVoucher] = useState<CreatedVoucher | null>(
    null,
  );
  const [secondaryVoucher, setSecondaryVoucher] =
    useState<CreatedVoucher | null>(null);
  const [completionNotice, setCompletionNotice] = useState<string | null>(null);
  const [isScanned, setIsScanned] = useState(false);
  const [hasAcceptedTerms, setHasAcceptedTerms] = useState(false);
  const [scannedUser, setScannedUser] = useState<ClientData | null>(null);
  const [vipBalance, setVipBalance] = useState<VipBalanceData | null>(null);
  const [preloadedVipBalance, setPreloadedVipBalance] =
    useState<VipBalanceData | null>(null);
  const [isVipLoading, setIsVipLoading] = useState(false);
  /** true mientras /client (y VIP) resuelven tras escaneo de DNI físico */
  const [isClientLookupPending, setIsClientLookupPending] = useState(false);
  const [showError, setShowError] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [showHelp, setShowHelp] = useState(false);
  const [recognizedScan, setRecognizedScan] = useState<RecognizedScan | null>(null);
  const [qrMockFlow, setQrMockFlow] = useState<QrMockFlow | null>(null);
  const qrMockFlowRef = useRef<QrMockFlow | null>(null);
  const pendingQrLocalRef = useRef<QrLocalParts | null>(null);
  useEffect(() => {
    if (
      selectedRaffle?.awaitingParticipantDni === false &&
      (selectedRaffle.fromQrLocal || selectedRaffle.fromQrWeb)
    ) {
      pendingQrLocalRef.current = null;
    }
  }, [selectedRaffle]);
  const [qrTicketCheckIn, setQrTicketCheckIn] =
    useState<QrTicketCheckInViewModel | null>(null);
  const updateQrMockFlow = useCallback((flow: QrMockFlow | null) => {
    qrMockFlowRef.current = flow;
    setQrMockFlow(flow);
  }, []);
  const [processingMessage, setProcessingMessage] = useState("");
  const [scanRawData, setScanRawData] = useState("");
  const [voucherData, setVoucherData] = useState<VoucherData | null>(null);
  const [showSessionTimeoutPrompt, setShowSessionTimeoutPrompt] =
    useState(false);
  const [sessionTimeoutPromptSecondsLeft, setSessionTimeoutPromptSecondsLeft] =
    useState(SESSION_CONFIRM_TIMEOUT_SECONDS);
  const [authSessionUserName, setAuthSessionUserName] = useState<string | null>(
    () => getAuthUserName(),
  );
  const authSessionUserNameRef = useRef<string | null>(authSessionUserName);
  useEffect(() => {
    authSessionUserNameRef.current = authSessionUserName;
  }, [authSessionUserName]);

  const refreshDomainInfo = useCallback(() => {
    setDomainInfo(getDomainInfo());
  }, []);

  const syncTotemSession = useCallback(
    async (userId?: number | string | null) => {
      const resolvedUserId = userId ?? getAuthUserId();
      const matchResult = await resolveTotemSession(resolvedUserId);
      refreshDomainInfo();
      return matchResult;
    },
    [refreshDomainInfo],
  );

  useEffect(() => {
    if (!initialToken) return;
    void syncTotemSession(getAuthUserId());
  }, [initialToken, syncTotemSession]);

  // Use refs for stable processing state and scanned DNI to avoid callback re-creations
  const isProcessingRef = useRef(false);
  const scannedDniRef = useRef<string | null>(null);
  const [isProcessingState, setIsProcessingState] = useState(false);
  const screenStartedAtRef = useRef<number | null>(null);
  const previousScreenRef = useRef<AppState>(currentScreen);
  const flowTimingRef = useRef<{ flow: FlowKind; startedAt: number } | null>(
    null,
  );

  useEffect(() => {
    screenStartedAtRef.current = Date.now();
  }, []);

  const startFlowTiming = useCallback((flow: FlowKind) => {
    flowTimingRef.current = { flow, startedAt: Date.now() };
    trackEvent("kiosk_flow_start", { flow });
  }, []);

  const endFlowTiming = useCallback((result: string) => {
    const activeFlow = flowTimingRef.current;
    if (!activeFlow) return;

    const durationMs = Math.max(0, Date.now() - activeFlow.startedAt);
    const durationSeconds = msToSeconds(durationMs);
    trackEvent("kiosk_flow_time", {
      flow: activeFlow.flow,
      result,
      duration_ms: durationMs,
      duration_seconds: durationSeconds,
    });
    flowTimingRef.current = null;
  }, []);

  const clearQrAwaitingParticipantDni = useCallback(() => {
    pendingQrLocalRef.current = null;
    setSelectedRaffle((prev) =>
      prev?.awaitingParticipantDni
        ? { ...prev, awaitingParticipantDni: false }
        : prev,
    );
  }, []);

  const openQrLocalConfirmation = useCallback(
    (parts: QrLocalParts, clientOverride?: ClientData | null) => {
      if (!isAuthenticated) {
        setCurrentScreen("LOGIN");
        return;
      }

      const activeClient = clientOverride ?? scannedUser;
      const hasParticipantDni = Boolean(activeClient?.dni?.trim());

      pendingQrLocalRef.current = hasParticipantDni ? null : parts;
      setSelectedRaffle({
        id: String(parts.prizeId),
        title: `Promoción ${parts.campaignCode}`,
        source: "cashable",
        apiVersion: "v2",
        fromQrLocal: true,
        qrLocalPrize: {
          campaignCode: parts.campaignCode,
          prizeId: parts.prizeId,
        },
        awaitingParticipantDni: !hasParticipantDni,
      });
      setShowError(false);
      setCurrentScreen("CONFIRMATION");
      startFlowTiming("raffle");
      debugFlow("qr_local_confirmation_open", {
        campaignCode: parts.campaignCode,
        prizeId: parts.prizeId,
        awaitingParticipantDni: !hasParticipantDni,
      });
    },
    [isAuthenticated, scannedUser, startFlowTiming],
  );

  const openQrWebConfirmation = useCallback(
    async (qrAccionWeb: string, clientOverride?: ClientData | null) => {
      if (!isAuthenticated) {
        setCurrentScreen("LOGIN");
        return;
      }

      const activeClient = clientOverride ?? scannedUser;
      const hasParticipantDni = Boolean(activeClient?.dni?.trim());

      isProcessingRef.current = true;
      setIsProcessingState(true);
      setProcessingMessage("Consultando promoción");
      try {
        const campana = await fetchCampanaByQrAccionWeb(qrAccionWeb);
        const prizePayload = mapQrWebCampanaToPrizeResponse(campana);
        const idCampana = prizePayload.id_campana;
        if (!idCampana) {
          throw new Error("No se pudo resolver la promoción del QR web.");
        }

        const idAccionWeb = Number(campana.id_accion_web ?? 0);
        const idPremioWeb = Number(campana.id_premio ?? 0);
        setSelectedRaffle({
          id: String(idCampana),
          title:
            prizePayload.nombre_campana?.trim() ||
            campana.nombre_campana?.trim() ||
            `Promoción QR ${qrAccionWeb}`,
          fromQrWeb: true,
          qrAccionWebCode: qrAccionWeb.trim(),
          qrWebMeta:
            idAccionWeb > 0 && idPremioWeb > 0
              ? {
                  id_accion_web: idAccionWeb,
                  qr_accion_web: qrAccionWeb.trim(),
                  id_premio: idPremioWeb,
                }
              : undefined,
          webBeneficiaryName: campana.nombre_apellido?.trim() || undefined,
          awaitingParticipantDni: !hasParticipantDni,
        });

        setShowError(false);
        setCurrentScreen("CONFIRMATION");
        startFlowTiming("raffle");
        debugFlow("qr_web_confirmation", {
          qrAccionWeb,
          idCampana,
          awaitingParticipantDni: !hasParticipantDni,
        });
      } catch (error) {
        console.error("[scanner] QR web no pudo cargar promoción", error);
        setErrorMessage(
          isQrWebAlreadyConvertedError(error)
            ? QR_WEB_ALREADY_CONVERTED_MESSAGE
            : INVALID_SCAN_USER_MESSAGE,
        );
        setShowError(true);
        trackEvent(
          isQrWebAlreadyConvertedError(error)
            ? "kiosk_scan_qr_web_already_converted"
            : "kiosk_scan_qr_web_unresolved",
        );
      } finally {
        isProcessingRef.current = false;
        setIsProcessingState(false);
        setProcessingMessage("");
      }
    },
    [isAuthenticated, scannedUser, startFlowTiming],
  );

  const openQrTicketCheckIn = useCallback(
    (
      ticketCode: string,
      clientOverride?: ClientData | null,
      showsTicket?: QrTicketCheckInViewModel["showsTicket"],
    ) => {
      if (!isAuthenticated) {
        setCurrentScreen("LOGIN");
        return;
      }
      const activeClient = clientOverride ?? scannedUser;
      const hasParticipantDni = Boolean(activeClient?.dni?.trim());
      setQrTicketCheckIn({
        ticketCode: ticketCode.trim(),
        awaitingParticipantDni: !hasParticipantDni,
        showsTicket,
      });
      setShowError(false);
      setCurrentScreen("QR_TICKET_CHECKIN");
      startFlowTiming("checkin");
      debugFlow("qr_ticket_checkin_open", {
        ticketCode,
        awaitingParticipantDni: !hasParticipantDni,
      });
    },
    [isAuthenticated, scannedUser, startFlowTiming],
  );

  const handleConfirmQrTicketCheckIn = useCallback(() => {
    if (
      !qrTicketCheckIn ||
      qrTicketCheckIn.awaitingParticipantDni ||
      !scannedUser?.dni?.trim()
    ) {
      return;
    }
    setCreatedVoucher(null);
    setSecondaryVoucher(null);
    setCompletionNotice(
      "Check-in demo · Ingreso registrado (sin operación real).",
    );
    setQrTicketCheckIn(null);
    setCurrentScreen("SUCCESS_CHECKIN");
    trackEvent("kiosk_qr_ticket_checkin_mock_success");
    endFlowTiming("success");
  }, [endFlowTiming, qrTicketCheckIn, scannedUser?.dni]);

  useEffect(() => {
    trackEvent("kiosk_screen_view", { screen: currentScreen });
    const now = Date.now();
    const previousScreen = previousScreenRef.current;

    if (previousScreen !== currentScreen) {
      const durationMs = Math.max(
        0,
        now - (screenStartedAtRef.current ?? now),
      );
      const durationSeconds = msToSeconds(durationMs);
      trackEvent("kiosk_screen_time", {
        screen: previousScreen,
        duration_ms: durationMs,
        duration_seconds: durationSeconds,
        value: durationSeconds,
      });
      previousScreenRef.current = currentScreen;
      screenStartedAtRef.current = now;
    }
  }, [currentScreen]);

  useEffect(() => {
    return () => {
      const durationMs = Math.max(
        0,
        Date.now() - (screenStartedAtRef.current ?? Date.now()),
      );
      const durationSeconds = msToSeconds(durationMs);
      trackEvent("kiosk_screen_time", {
        screen: previousScreenRef.current,
        duration_ms: durationMs,
        duration_seconds: durationSeconds,
        value: durationSeconds,
      });
    };
  }, []);

  const shouldBypassTerms = useCallback(
    (client: ClientData | null) => Number(client?.conversionsCount ?? 0) > 0,
    [],
  );

  const blockAgeVerification = useCallback(
    (result: ReturnType<typeof verifyMinimumAge>, dni: string): boolean => {
      if (result.status === "adult") return false;

      setIsClientLookupPending(false);

      setIsScanned(false);
      setHasAcceptedTerms(false);
      setScannedUser(null);
      setScanRawData("");
      scannedDniRef.current = null;
      setErrorMessage(
        result.status === "underage"
          ? "Para participar de nuestras promociones es necesario tener 18 años o más. Gracias por comprender."
          : "No pudimos verificar tu edad. Volvé a escanear tu DNI.",
      );
      setShowError(true);
      debugFlow("scan_blocked_age_verification", { dni, ...result });
      return true;
    },
    [],
  );

  const clearSessionTimeoutPrompt = useCallback(() => {
    setShowSessionTimeoutPrompt(false);
    setSessionTimeoutPromptSecondsLeft(SESSION_CONFIRM_TIMEOUT_SECONDS);
  }, []);

  const openSessionTimeoutPrompt = useCallback(() => {
    setShowSessionTimeoutPrompt(true);
    setSessionTimeoutPromptSecondsLeft(SESSION_CONFIRM_TIMEOUT_SECONDS);
    trackEvent("kiosk_session_timeout_prompt_shown");
  }, []);

  const resetSession = useCallback((timeoutMetrics?: InactivityTimeoutMetrics) => {
    updateQrMockFlow(null);
    pendingQrLocalRef.current = null;
    setQrTicketCheckIn(null);
    setRecognizedScan(null);
    const idleMs =
      timeoutMetrics?.idleMs ?? INACTIVITY_LIMIT + INACTIVITY_LINGER_MS;
    const idleSeconds = msToSeconds(idleMs);
    debugFlow("reset_session", { isAuthenticated });
    clearSessionTimeoutPrompt();
    setCurrentScreen("HOME");
    setSelectedRaffle(null);
    setCreatedVoucher(null);
    setSecondaryVoucher(null);
    setCompletionNotice(null);
    setIsScanned(false);
    setHasAcceptedTerms(false);
    setIsClientLookupPending(false);
    setScannedUser(null);
    setVipBalance(null);
    setScanRawData("");
    setVoucherData(null);
    setShowError(false);
    setShowHelp(false);
    scannedDniRef.current = null;
    isProcessingRef.current = false;
    setIsProcessingState(false);
    clearKioskSessionId();
    trackEvent("kiosk_session_reset", { authenticated: isAuthenticated });
    trackEvent("kiosk_idle_time", {
      timeout_ms: timeoutMetrics?.timeoutMs ?? INACTIVITY_LIMIT,
      linger_ms: timeoutMetrics?.lingerMs ?? INACTIVITY_LINGER_MS,
      idle_ms: idleMs,
      idle_seconds: idleSeconds,
      value: idleSeconds,
    });
    endFlowTiming("timeout");
  }, [clearSessionTimeoutPrompt, endFlowTiming, isAuthenticated, updateQrMockFlow]);

  useEffect(() => {
    if (isProcessingState && showSessionTimeoutPrompt) {
      clearSessionTimeoutPrompt();
    }
  }, [clearSessionTimeoutPrompt, isProcessingState, showSessionTimeoutPrompt]);

  useEffect(() => {
    if (!showSessionTimeoutPrompt || isProcessingState) return;

    const promptStartedAt = Date.now();
    const intervalId = window.setInterval(() => {
      const elapsedMs = Date.now() - promptStartedAt;
      const remainingMs = Math.max(0, SESSION_CONFIRM_TIMEOUT_MS - elapsedMs);
      setSessionTimeoutPromptSecondsLeft(Math.max(0, Math.ceil(remainingMs / 1000)));
    }, 250);

    const timeoutId = window.setTimeout(() => {
      resetSession({
        idleMs:
          INACTIVITY_LIMIT +
          INACTIVITY_LINGER_MS +
          SESSION_CONFIRM_TIMEOUT_MS,
        timeoutMs: INACTIVITY_LIMIT,
        lingerMs: INACTIVITY_LINGER_MS + SESSION_CONFIRM_TIMEOUT_MS,
      });
    }, SESSION_CONFIRM_TIMEOUT_MS);

    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(timeoutId);
    };
  }, [isProcessingState, resetSession, showSessionTimeoutPrompt]);

  const handleBackToHome = useCallback(() => {
    updateQrMockFlow(null);
    pendingQrLocalRef.current = null;
    setQrTicketCheckIn(null);
    setRecognizedScan(null);
    debugFlow("back_to_home");
    setCurrentScreen("HOME");
    setSelectedRaffle(null);
    setCreatedVoucher(null);
    setSecondaryVoucher(null);
    setCompletionNotice(null);
    setVoucherData(null);
    setShowError(false);
    setShowHelp(false);
    trackEvent("kiosk_back_home");
    endFlowTiming("back_home");
  }, [endFlowTiming, updateQrMockFlow]);

  const handleClientApiError = useCallback((msg: string) => {
    setIsProcessingState(false);
    setErrorMessage(msg);
    setShowError(true);
  }, []);

  const beginProcessingOverlay = useCallback(
    (message = "Procesando premio") => {
      clearSessionTimeoutPrompt();
      setProcessingMessage(message);
      setIsProcessingState(true);
    },
    [clearSessionTimeoutPrompt],
  );

  const { fetchClientByDni, fetchVipBalance, fetchVoucherByQR } =
    useClientApi(handleClientApiError);

  const handleScan = useCallback(
    async (rawScan: string) => {
      // Use ref check to prevent re-creation of this function when isProcessing changes
      if (!isAuthenticated || isProcessingRef.current) return;
      const normalizedRawScan = rawScan.trim();
      if (!normalizedRawScan) return;
      trackEvent("kiosk_scan_received", {
        raw_length: normalizedRawScan.length,
        has_separator: /[[@"\u00B2]/.test(normalizedRawScan),
      });

      isProcessingRef.current = true;
      setIsProcessingState(true);
      setProcessingMessage("Procesando Escaneo");
      const prevIsScanned = isScanned;
      setScanRawData(normalizedRawScan);
      debugFlow("scan_received", {
        rawLength: normalizedRawScan.length,
        prevIsScanned,
      });

      // Identify DNI early to check for redundancy
      const parsedData = parseDniScan(normalizedRawScan);
      const extractedDni =
        parsedData?.dni || extractDniFromScan(normalizedRawScan);
      console.log("[kiosk-flow] DNI parsed from scan:", {
        dni: extractedDni || null,
        rawLength: normalizedRawScan.length,
      });

      // Fix: If it's effectively the same scan (same DNI or same QR without DNI), ignore it to avoid resetting TOS
      if (isScanned && scannedDniRef.current === extractedDni) {
        debugFlow("scan_redundant_ignored", { dni: extractedDni || "QR-Only" });
        isProcessingRef.current = false;
        setIsProcessingState(false);
        trackEvent("kiosk_scan_ignored_duplicate");
        return scannedUser ?? undefined;
      }

      const releaseScanOverlay = () => {
        isProcessingRef.current = false;
        setIsProcessingState(false);
      };

      const scanLogContext = {
        rawText: normalizedRawScan,
        userId: String(getAuthUserId() ?? 0),
        userName: String(
          authSessionUserNameRef.current || getAuthUserName() || "UNKNOWN",
        ),
        domainName: domainInfo.domain,
      };

      try {
        const parsedData = parseDniScan(normalizedRawScan);
        const extractedDni =
          parsedData?.dni || extractDniFromScan(normalizedRawScan);

        if (!extractedDni && normalizedRawScan.length > 10) {
          setScannedUser({
            dni: "",
            firstName: parsedData?.firstName || "",
            lastName: parsedData?.lastName || "",
            gender: parsedData?.gender || "",
            birthDate: parsedData?.birthDate || "",
            provincia: "",
            localidad: "",
            direccion: "",
            phone: "",
            email: "",
          });
          setIsScanned(true);
          setHasAcceptedTerms(false);
          void reportScanLog({
            ...scanLogContext,
            status: "SUCCESS",
          });
          debugFlow("scan_qr_without_dni", {
            rawLength: normalizedRawScan.length,
          });
          return;
        }

        if (!extractedDni) {
          if (
            normalizedRawScan.length > 5 &&
            /^[a-zA-Z0-9]+$/.test(normalizedRawScan)
          ) {
            const voucher = await fetchVoucherByQR(normalizedRawScan);
            if (voucher) {
              setVoucherData(voucher);
              setCurrentScreen("VOUCHER_INFO");
              void reportScanLog({
                ...scanLogContext,
                status: "SUCCESS",
              });
              debugFlow("voucher_qr_detected", { qr: normalizedRawScan });
              trackEvent("kiosk_voucher_qr_detected");
              return;
            }
          }

          setErrorMessage("No se pudo leer el DNI del código escaneado");
          setShowError(true);
          void reportScanLog({
            ...scanLogContext,
            status: "ERROR",
            errorMessage: "No se pudo leer el DNI del código escaneado",
          });
          debugFlow("scan_invalid_no_dni");
          trackEvent("kiosk_scan_failed_no_document");
          return;
        }

        const scanAge = verifyMinimumAge([parsedData?.birthDate]);
        if (scanAge.status === "underage") {
          blockAgeVerification(scanAge, extractedDni);
          return;
        }

        const provisionalClient = buildProvisionalClientFromScan(
          parsedData,
          extractedDni,
        );
        const verifiedFromScan = scanAge.status === "adult";
        setScannedUser(verifiedFromScan ? provisionalClient : null);
        setVipBalance(null);
        setIsScanned(verifiedFromScan);
        setHasAcceptedTerms(false);
        scannedDniRef.current = extractedDni;
        void reportScanLog({
          ...scanLogContext,
          status: "SUCCESS",
        });
        debugFlow("scan_ready_from_parse", {
          dni: extractedDni,
          firstName: provisionalClient.firstName,
          lastName: provisionalClient.lastName,
        });
        trackEvent("kiosk_scan_ready_from_parse", { dni: extractedDni });

        const enrichDni = extractedDni;
        setIsClientLookupPending(true);
        const lookup = (async () => {
          console.log("[kiosk-flow] Enriquecimiento en segundo plano:", {
            dni: enrichDni,
            clientDb: true,
            nosis: isNosisApiEnabledForSite(),
            vip: isVipBalanceApiEnabledForSite(),
          });
          if (isVipBalanceApiEnabledForSite()) {
            setIsVipLoading(true);
          }
          try {
            const [backendClient, vipData] = await Promise.all([
              fetchClientByDni(enrichDni, { strictNotFound: false }),
              fetchVipBalance(enrichDni),
            ]);
            if (scannedDniRef.current !== enrichDni) {
              debugFlow("scan_enrich_stale_ignored", { dni: enrichDni });
              return null;
            }

            const result = verifyMinimumAge([
              backendClient?.nosisBirthDate,
              getClientBirthDateForAge(backendClient),
              parsedData?.birthDate,
            ]);
            if (blockAgeVerification(result, enrichDni)) return null;

            let resolvedClient = provisionalClient;
            if (backendClient) {
              const hydratedClient = mergeNosisWithScanData(
                backendClient,
                parsedData,
                enrichDni,
              );
              resolvedClient = hydratedClient;
              const bypassTerms = shouldBypassTerms(hydratedClient);
              setHasAcceptedTerms(bypassTerms);
              debugFlow("scan_client_found", {
                dni: enrichDni,
                conversionsCount: hydratedClient.conversionsCount ?? 0,
                bypassTerms,
                source: hydratedClient.dataSource || "backend",
              });
              trackEvent("kiosk_scan_resolved_client", {
                source: hydratedClient.dataSource || "backend",
                bypass_terms: bypassTerms,
              });
            } else {
              debugFlow("scan_client_fallback", { dni: enrichDni });
              trackEvent("kiosk_scan_unresolved_fallback");
            }

            setScannedUser(resolvedClient);
            setIsScanned(true);
            setVipBalance(normalizeVipBalanceForHome(vipData));
            return resolvedClient;
          } catch (error) {
            console.error("[kiosk-flow] Enriquecimiento en segundo plano falló", error);
            if (!verifiedFromScan && scannedDniRef.current === enrichDni) {
              blockAgeVerification(scanAge, enrichDni);
            }
            return null;
          } finally {
            if (scannedDniRef.current === enrichDni) {
              setIsClientLookupPending(false);
            }
            if (isVipBalanceApiEnabledForSite()) {
              setIsVipLoading(false);
            }
          }
        })();

        if (verifiedFromScan) return provisionalClient;
        return await lookup;
      } finally {
        releaseScanOverlay();
      }
    },
    [
      blockAgeVerification,
      fetchClientByDni,
      fetchVipBalance,
      fetchVoucherByQR,
      isAuthenticated,
      isScanned,
      scannedUser,
      domainInfo.domain,
      domainInfo.brandVariant,
      shouldBypassTerms,
    ],
  );

  const handleScanStart = useCallback(() => {
    if (!isAuthenticated || isProcessingRef.current) return;
    setProcessingMessage("Procesando Escaneo");
    setIsProcessingState(true);
    debugFlow("scan_input_started");
  }, [isAuthenticated]);

  const handleScanAbort = useCallback(() => {
    if (isProcessingRef.current) return;
    setIsProcessingState(false);
    debugFlow("scan_input_aborted");
  }, []);

  // Disable the scanner on the login screen so typing credentials doesn't
  // interfere with the hidden scanner input or trigger scan callbacks.
  const scannerCallbacks = useMemo(
    () => ({
      onScanStart: handleScanStart,
      onScanAbort: handleScanAbort,
    }),
    [handleScanStart, handleScanAbort],
  );

  const handleMainScan = useCallback(async (rawScan: string) => {
    if (!isAuthenticated || isProcessingRef.current) return;
    const scan = classifyScanCode(rawScan);
    console.log("[scanner] Código reconocido", { type: scan.type, code: scan.code, length: scan.code.length });
    if (scan.type === "DNI" || scan.type === "UNKNOWN") {
      logDniScanDiagnostics(rawScan, `classify:${scan.type}`);
    }
    setIsProcessingState(false);

    if (scan.type === "DNI") {
      const previous = qrMockFlowRef.current;
      const pending: QrMockFlow | null = previous ? { ...previous, phase: "AWAITING_DNI", dni: "" } : null;
      if (pending) updateQrMockFlow(pending);
      try {
        const client = await handleScan(scan.code);
        if (client?.dni) {
          setSelectedRaffle((prev) => {
            if (!prev?.awaitingParticipantDni) return prev;
            if (!prev.fromQrLocal && !prev.fromQrWeb) return prev;
            return { ...prev, awaitingParticipantDni: false };
          });
          setQrTicketCheckIn((prev) => {
            if (!prev?.awaitingParticipantDni) return prev;
            return { ...prev, awaitingParticipantDni: false };
          });
        }
        const pendingQrLocal = pendingQrLocalRef.current;
        if (
          client?.dni &&
          pendingQrLocal &&
          currentScreen !== "CONFIRMATION"
        ) {
          pendingQrLocalRef.current = null;
          openQrLocalConfirmation(pendingQrLocal, client);
          return;
        }
        if (client?.dni && pending && qrMockFlowRef.current === pending) {
          updateQrMockFlow(identifyQrMockFlow(pending, client.dni));
          console.log("[scanner] DNI leído para operación mock", { type: pending.scan.type, dni: client.dni });
        }
      } catch (error) {
        console.error("[scanner] No se pudo consultar el DNI", error);
        setErrorMessage("No pudimos consultar tu DNI. Por favor, intentá nuevamente.");
        setShowError(true);
      }
      return;
    }
    if (qrMockFlowRef.current?.phase === "AWAITING_DNI") {
      setErrorMessage("¡Ya casi estamos! Escaneá tu DNI para continuar.");
      setShowError(true);
      return;
    }
    if (scan.type === "QR_LOCAL") {
      const parts = parseQrLocalCode(scan.code);
      if (!parts) {
        setErrorMessage(INVALID_SCAN_USER_MESSAGE);
        setShowError(true);
        trackEvent("kiosk_scan_invalid_format", { type: scan.type });
        return;
      }
      openQrLocalConfirmation(parts);
      return;
    }
    if (scan.type === "QR_TICKET") {
      if (!isAuthenticated) {
        setCurrentScreen("LOGIN");
        return;
      }
      isProcessingRef.current = true;
      setIsProcessingState(true);
      setProcessingMessage("Consultando entrada");
      try {
        const showsTicket = await fetchShowsTicketByQr(scan.code);
        console.log("[shows-ticket] entrada EMITIDO", showsTicket);
        openQrTicketCheckIn(scan.code, undefined, showsTicket);
      } catch (error) {
        console.error("[shows-ticket] consulta fallida", error);
        setErrorMessage(
          error instanceof Error
            ? error.message
            : INVALID_SCAN_USER_MESSAGE,
        );
        setShowError(true);
        trackEvent("kiosk_scan_shows_ticket_failed", { ticket_qr: scan.code });
      } finally {
        isProcessingRef.current = false;
        setIsProcessingState(false);
        setProcessingMessage("");
      }
      return;
    }
    if (scan.type === "QR_WEB") {
      await openQrWebConfirmation(scan.code);
      return;
    }
    const flow = startQrMockFlow(scan, isScanned ? scannedUser?.dni : "");
    if (flow) {
      setShowError(false);
      setShowHelp(false);
      updateQrMockFlow(flow);
      setCurrentScreen("QR_MOCK_FLOW");
      return;
    }
    setErrorMessage(INVALID_SCAN_USER_MESSAGE);
    setShowError(true);
    trackEvent("kiosk_scan_invalid_format", { type: scan.type });
  }, [
    isAuthenticated,
    handleScan,
    openQrLocalConfirmation,
    openQrWebConfirmation,
    openQrTicketCheckIn,
    updateQrMockFlow,
    isScanned,
    scannedUser?.dni,
    currentScreen,
  ]);

  const closeRecognizedScan = useCallback(() => {
    setRecognizedScan(null);
  }, []);

  const awaitingParticipantScan =
    (currentScreen === "CONFIRMATION" &&
      Boolean(selectedRaffle?.awaitingParticipantDni)) ||
    (currentScreen === "QR_TICKET_CHECKIN" &&
      Boolean(qrTicketCheckIn?.awaitingParticipantDni));

  const scannerEnabled =
    currentScreen !== "LOGIN" &&
    !recognizedScan &&
    qrMockFlow?.phase !== "DONE" &&
    (currentScreen !== "CONFIRMATION" &&
    currentScreen !== "QR_TICKET_CHECKIN"
      ? true
      : awaitingParticipantScan);

  useScanner(handleMainScan, scannerCallbacks, scannerEnabled);

  const handleConfirmQrMock = useCallback(() => {
    const flow = qrMockFlowRef.current;
    if (!flow || flow.phase !== "READY") return;
    updateQrMockFlow(completeQrMockFlow(flow));
    console.log("[scanner] Operación mock completada", { type: flow.scan.type, code: flow.scan.code, dni: flow.dni });
  }, [updateQrMockFlow]);

  const canStartEnrollment = Boolean(
    isAuthenticated &&
    isScanned &&
    hasAcceptedTerms &&
    scannedUser?.dni?.trim(),
  );
  const isSuccessScreen =
    currentScreen === "SUCCESS_ENROLLMENT" ||
    currentScreen === "SUCCESS_CHECKIN";

  useEffect(() => {
    if (!isSuccessScreen || !showSessionTimeoutPrompt) return;
    clearSessionTimeoutPrompt();
  }, [clearSessionTimeoutPrompt, isSuccessScreen, showSessionTimeoutPrompt]);

  const inactivityTimeoutMs =
    currentScreen === "VIP_CLUB" ? VIP_CLUB_INACTIVITY_LIMIT : INACTIVITY_LIMIT;

  const { secondsLeft, isLingering } = useInactivityCountdown(
    !showSessionTimeoutPrompt &&
      !isSuccessScreen &&
      !isProcessingState &&
      (canStartEnrollment ||
        (currentScreen !== "HOME" && currentScreen !== "LOGIN")),
    inactivityTimeoutMs,
    resetSession,
    INACTIVITY_LINGER_MS,
    openSessionTimeoutPrompt,
  );

  const handleContinueSession = useCallback(() => {
    clearSessionTimeoutPrompt();
    trackEvent("kiosk_session_timeout_prompt_continue");
  }, [clearSessionTimeoutPrompt]);

  const handleManualDniEntry = useCallback(
    async (dni: string): Promise<boolean> => {
      if (!isAuthenticated) {
        setCurrentScreen("LOGIN");
        return false;
      }

      const normalizedDni = dni.trim();
      if (!isValidDni(normalizedDni)) {
        setErrorMessage("El DNI ingresado no es válido.");
        setShowError(true);
        debugFlow("manual_dni_invalid", { dniLength: normalizedDni.length });
        trackEvent("kiosk_manual_entry_invalid", {
          length: normalizedDni.length,
        });
        return false;
      }

      const [backendClient, vipData] = await Promise.all([
        fetchClientByDni(normalizedDni, { strictNotFound: false }),
        fetchVipBalance(normalizedDni),
      ]);

      if (backendClient) {
        const result = verifyMinimumAge([
          backendClient.nosisBirthDate,
          getClientBirthDateForAge(backendClient),
        ]);
        if (blockAgeVerification(result, normalizedDni)) {
          return false;
        }

        const bypassTerms = shouldBypassTerms(backendClient);
        setScanRawData("manual");
        setScannedUser(backendClient);
        setVipBalance(normalizeVipBalanceForHome(vipData));
        setIsScanned(true);
        setHasAcceptedTerms(bypassTerms);
        scannedDniRef.current = normalizedDni;
        debugFlow("manual_dni_found", {
          dni: normalizedDni,
          conversionsCount: backendClient.conversionsCount ?? 0,
          bypassTerms,
        });
        trackEvent("kiosk_manual_entry_success", {
          source: backendClient.dataSource || "backend",
          bypass_terms: bypassTerms,
        });
        return true;
      }
      debugFlow("manual_dni_not_found", { dni: normalizedDni });
      trackEvent("kiosk_manual_entry_not_found");
      return false;
    },
    [
      blockAgeVerification,
      fetchClientByDni,
      fetchVipBalance,
      isAuthenticated,
      shouldBypassTerms,
    ],
  );


  const handleConfirmRegistration = useCallback(
    async (prizeIds: number[], ticketPrizeIds: number[]) => {
      if (!scannedUser || !selectedRaffle || isProcessingRef.current) return;
      const gen2TicketPrizeIds = ticketPrizeIdsForGen2(ticketPrizeIds);
      const gen2TicketPrizeIdsSet = new Set(gen2TicketPrizeIds);
      const normalizedPrizeIds = [...new Set(prizeIds)]
        .filter((prizeId) => Number.isSafeInteger(prizeId) && prizeId > 0)
        .slice(0, 2);
      const prizeId = normalizedPrizeIds[0];
      if (!prizeId) return;
      debugFlow("confirm_registration", {
        raffleId: selectedRaffle.id,
        prizeIds: normalizedPrizeIds,
        dni: scannedUser.dni,
      });

      if (selectedRaffle.apiVersion === "v2") {
        isProcessingRef.current = true;
        setIsProcessingState(true);
        setProcessingMessage("Procesando premio");
        try {
          if (gen2TicketPrizeIds.length > 0 && !getGen2Printer()) {
            const printer = await ensureGen2PrinterConnected();
            if (!printer) {
              throw new Error(getGen2ConnectionErrorMessage());
            }
          }
          const response = await fetch(`${API_V2_URL}/conversion`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
              ...getAuthHeaders(),
            },
            body: JSON.stringify({
              id_premios: normalizedPrizeIds,
              n_documento: scannedUser.dni,
              scan_dni: scanRawData || scannedUser.dni,
              observacion: "Canje desde terminal v2",
              tipo_documento: "DNI",
              apellido: scannedUser.lastName,
              nombre: scannedUser.firstName,
              genero: scannedUser.gender,
              fecha_nacimiento: scannedUser.birthDate,
              localidad: scannedUser.localidad || "",
              provincia: scannedUser.provincia || "",
              direccion: scannedUser.direccion || "",
              celular: scannedUser.phone || "",
              mail: scannedUser.email || "",
              id_usuario: getAuthUserId() ?? 429,
            }),
          });
          const raw = await response.text();
          let payload: {
            ok?: boolean;
            error?: string;
            id_cliente?: string;
            id_conversiones?: string[];
            qr_vouchers?: string[];
            descripciones_premio?: string[];
          } = {};
          try {
            payload = raw ? JSON.parse(raw) : {};
          } catch {
            throw new Error(raw || "¡Ups! No pudimos completar tu canje. Intentá nuevamente y, si el problema continúa, nuestro equipo puede ayudarte.");
          }
          if (!response.ok || payload.ok === false) {
            throw new Error(payload.error || "¡Ups! No pudimos completar tu canje. Intentá nuevamente y, si el problema continúa, nuestro equipo puede ayudarte.");
          }
          const vouchers = payload.qr_vouchers ?? [];
          const conversions = payload.id_conversiones ?? [];
          const descriptions = payload.descripciones_premio ?? [];
          const created = normalizedPrizeIds.map((prizeId, index) => ({
            es_ticket: gen2TicketPrizeIdsSet.has(prizeId) ? 1 : 0,
            id_conversion: Number(conversions[index] ?? 0),
            descripcion_premio: descriptions[index] || `Premio ${prizeId}`,
            nombre_campana: selectedRaffle.title,
            n_documento: scannedUser.dni,
            nombre: scannedUser.firstName,
            apellido: scannedUser.lastName,
            qr_voucher: vouchers[index] || vouchers[0] || "",
          }));
          if (!created[0]?.qr_voucher) {
            throw new Error("La conversión no devolvió un qr_voucher.");
          }
          if (gen2TicketPrizeIds.length > 0) {
            const printer = getGen2Printer() ?? (await ensureGen2PrinterConnected());
            if (!printer) {
              throw new Error(getGen2ConnectionErrorMessage());
            }
            for (const voucher of created) {
              if (voucher.es_ticket !== 1) continue;
              const printResult = await printVoucherTicket(
                voucher.qr_voucher,
                printer,
              );
              const ticketPrinted = finalizeGen2PrintAfterConversion(
                printResult,
                setCompletionNotice,
              );
              Object.assign(
                voucher,
                mergeTicketDisplayIntoVoucher(voucher, printResult),
              );
              if (voucher.es_ticket === 1 && !ticketPrinted) {
                voucher.es_ticket = 0;
              }
            }
            await disconnectAfterGen2Flow();
          }
          setCreatedVoucher(created[0] ?? null);
          setSecondaryVoucher(created[1] ?? null);
          setCurrentScreen("SUCCESS_ENROLLMENT");
          endFlowTiming("success");
        } catch (error) {
          console.error("[conversion-v2] Error al completar canje", error);
          setErrorMessage(
            error instanceof Error
              ? error.message
              : "No se pudo completar el canje.",
          );
          setShowError(true);
          endFlowTiming("error");
        } finally {
          isProcessingRef.current = false;
          setIsProcessingState(false);
        }
        return;
      }

      if (selectedRaffle.source === "cashable") {
        isProcessingRef.current = true;
        setIsProcessingState(true);
        setProcessingMessage("Procesando premio");

        let printer = gen2TicketPrizeIds.length > 0 ? getGen2Printer() : null;
        if (gen2TicketPrizeIds.length > 0 && !printer) {
          printer = await ensureGen2PrinterConnected();
        }
        if (gen2TicketPrizeIds.length > 0 && !printer) {
          setErrorMessage(getGen2ConnectionErrorMessage());
          setShowError(true);
          isProcessingRef.current = false;
          setIsProcessingState(false);
          return;
        }

        const createdVouchers: CreatedVoucher[] = [];
        try {
          for (const currentPrizeId of normalizedPrizeIds) {
            const body = {
              id_premio: currentPrizeId,
              id_campana: Number(selectedRaffle.id),
              scan_dni: scanRawData || scannedUser.dni,
              n_documento: scannedUser.dni,
              observacion: "Canje desde terminal",
              tipo_documento: "DNI",
              apellido: scannedUser.lastName,
              nombre: scannedUser.firstName,
              genero: scannedUser.gender,
              fecha_nacimiento: scannedUser.birthDate,
              localidad: scannedUser.localidad || "",
              provincia: scannedUser.provincia || "",
              direccion: scannedUser.direccion || "",
              celular: scannedUser.phone || "",
              mail: scannedUser.email || "",
              id_usuario: getAuthUserId() ?? 429,
            };
            const conversionResponse = await fetch(`${API_V1_URL}/conversion`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
                ...getAuthHeaders(),
              },
              body: JSON.stringify(body),
            });
            const conversionData = await conversionResponse.json();
            if (!conversionResponse.ok || !conversionData.ok) {
              throw new Error(
                conversionData.message || "No se pudo generar el voucher.",
              );
            }

            const responseData = conversionData.data ?? {};
            const qrVoucher = String(
              responseData.qr_voucher ?? responseData.qr_vouchers?.[0] ?? "",
            ).trim();
            if (!qrVoucher) {
              throw new Error("La conversión no devolvió un qr_voucher.");
            }

            const isTicket = gen2TicketPrizeIdsSet.has(currentPrizeId);
            console.info("[conversion] Premio listo para canjear", {
              id_premio: currentPrizeId,
              qr_voucher: qrVoucher,
              tipo: isTicket ? "ticket" : "voucher",
            });

            let esTicket = isTicket ? 1 : 0;
            let ticketDisplay: Partial<TitoTicketDisplayFields> = {};
            if (isTicket) {
              const printResult = await printVoucherTicket(qrVoucher, printer!);
              const ticketPrinted = finalizeGen2PrintAfterConversion(
                printResult,
                setCompletionNotice,
              );
              ticketDisplay = mergeTicketDisplayIntoVoucher({}, printResult);
              if (!ticketPrinted) esTicket = 0;
            }

            createdVouchers.push({
              es_ticket: esTicket,
              ...(isTicket
                ? {
                    importe:
                      ticketDisplay.importe ?? Number(responseData.monto ?? 0),
                    moneda: "ARS" as const,
                    ...ticketDisplay,
                  }
                : {}),
              id_conversion: Number(responseData.id_conversion ?? 0),
              descripcion_premio: String(
                responseData.premio ?? responseData.descripcion_premio ?? `Premio ${currentPrizeId}`,
              ),
              nombre_campana: selectedRaffle.title,
              n_documento: scannedUser.dni,
              nombre: scannedUser.firstName,
              apellido: scannedUser.lastName,
              qr_voucher: qrVoucher,
            });
          }

          setCreatedVoucher(createdVouchers[0] ?? null);
          setSecondaryVoucher(createdVouchers[1] ?? null);
          setCurrentScreen("SUCCESS_ENROLLMENT");
          endFlowTiming("success");
        } catch (error) {
          console.error("[cashable] Error al completar canje", error);
          setErrorMessage(
            error instanceof Error
              ? error.message
              : "No se pudo completar el canje.",
          );
          setShowError(true);
          endFlowTiming("error");
        } finally {
          if (gen2TicketPrizeIds.length > 0) {
            await disconnectAfterGen2Flow();
          }
          isProcessingRef.current = false;
          setIsProcessingState(false);
        }
        return;
      }

      if (selectedRaffle.fromQrWeb) {
        const qrMeta = selectedRaffle.qrWebMeta;
        const qrCode = selectedRaffle.qrAccionWebCode?.trim() ?? "";
        if (!qrMeta?.id_accion_web || !qrCode) {
          setErrorMessage(
            "No se pudo resolver la acción web de este QR. Volvé a escanear el código.",
          );
          setShowError(true);
          return;
        }

        isProcessingRef.current = true;
        setIsProcessingState(true);
        setProcessingMessage("Registrando participación");

        const minDelay = new Promise((resolve) => setTimeout(resolve, 1500));

        try {
          const response = await fetch(`${API_V2_URL}/conversion`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
              ...getAuthHeaders(),
            },
            body: JSON.stringify({
              id_accion_web: qrMeta.id_accion_web,
              qr_accion_web: qrMeta.qr_accion_web,
              n_documento: scannedUser.dni,
              scan_dni: scanRawData || scannedUser.dni,
              observacion: "Participación desde terminal (QR web)",
              tipo_documento: "DNI",
              apellido: scannedUser.lastName,
              nombre: scannedUser.firstName,
              genero: scannedUser.gender,
              fecha_nacimiento: scannedUser.birthDate,
              localidad: scannedUser.localidad || "",
              provincia: scannedUser.provincia || "",
              direccion: scannedUser.direccion || "",
              celular: scannedUser.phone || "",
              mail: scannedUser.email || "",
              id_usuario: getAuthUserId() ?? 429,
            }),
          });
          const raw = await response.text();
          let payload: {
            ok?: boolean;
            error?: string;
            id_conversiones?: string[];
            qr_vouchers?: string[];
            descripciones_premio?: string[];
          } = {};
          try {
            payload = raw ? JSON.parse(raw) : {};
          } catch {
            throw new Error(raw || "¡Ups! No pudimos completar tu canje. Intentá nuevamente y, si el problema continúa, nuestro equipo puede ayudarte.");
          }
          await minDelay;

          if (!response.ok || payload.ok === false) {
            const message =
              payload.error ||
              (response.status === 401
                ? "Esta acción web ya fue registrada."
                : "No se pudo completar el registro con este QR.");
            setErrorMessage(message);
            setShowError(true);
            trackEvent("kiosk_qr_web_conversion_error", { status: response.status });
            endFlowTiming("error");
            return;
          }

          const qrVoucher = String(payload.qr_vouchers?.[0] ?? "").trim();
          const idConversion = Number(payload.id_conversiones?.[0] ?? 0);
          const descripcion =
            payload.descripciones_premio?.[0] ||
            `Premio ${qrMeta.id_premio}`;

          let ticketPrinted = false;
          let ticketDisplay: Partial<TitoTicketDisplayFields> = {};
          if (gen2TicketPrizeIds.length > 0) {
            const printer =
              getGen2Printer() ?? (await ensureGen2PrinterConnected());
            if (!printer) {
              throw new Error(getGen2ConnectionErrorMessage());
            }
            for (const ticketPrizeId of gen2TicketPrizeIds) {
              if (ticketPrizeId !== qrMeta.id_premio) continue;
              const printResult = await printVoucherTicket(qrVoucher, printer);
              ticketPrinted = finalizeGen2PrintAfterConversion(
                printResult,
                setCompletionNotice,
              );
              ticketDisplay = mergeTicketDisplayIntoVoucher({}, printResult);
            }
            await disconnectAfterGen2Flow();
          }

          if (!qrVoucher) {
            throw new Error("La conversión no devolvió un qr_voucher.");
          }

          const wasTicketPrize = gen2TicketPrizeIds.includes(qrMeta.id_premio);

          setCreatedVoucher({
            es_ticket: wasTicketPrize && ticketPrinted ? 1 : 0,
            id_conversion: idConversion,
            descripcion_premio: descripcion,
            nombre_campana: selectedRaffle.title,
            n_documento: scannedUser.dni,
            nombre: scannedUser.firstName,
            apellido: scannedUser.lastName,
            qr_voucher: qrVoucher,
            ...(wasTicketPrize && ticketPrinted ? ticketDisplay : {}),
          });
          setCurrentScreen("SUCCESS_ENROLLMENT");
          debugFlow("qr_web_registration_success", {
            conversionId: idConversion,
            id_accion_web: qrMeta.id_accion_web,
          });
          trackEvent("kiosk_qr_web_conversion_success");
          endFlowTiming("success");
        } catch (error) {
          console.error("[conversion-qr-web]", error);
          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Error de conexión al confirmar participación",
          );
          setShowError(true);
          endFlowTiming("network_error");
        } finally {
          isProcessingRef.current = false;
          setIsProcessingState(false);
        }
        return;
      }

      isProcessingRef.current = true;
      setIsProcessingState(true);
      setProcessingMessage("Registrando Participación");

      const minDelay = new Promise((resolve) => setTimeout(resolve, 2000));

      try {
        const body = {
          id_premio: prizeId,
          id_campana: parseInt(selectedRaffle.id),
          scan_dni: scanRawData || "manual",
          n_documento: scannedUser.dni || extractDniFromScan(scanRawData),
          observacion: "Participación desde terminal",
          tipo_documento: "DNI",
          apellido: scannedUser.lastName,
          nombre: scannedUser.firstName,
          genero: scannedUser.gender,
          fecha_nacimiento: scannedUser.birthDate,
          localidad: scannedUser.localidad || "",
          provincia: scannedUser.provincia || "",
          direccion: scannedUser.direccion || "",
          celular: scannedUser.phone || "",
          mail: scannedUser.email || "",
          id_usuario: getAuthUserId() ?? 429,
        };

        const response = await fetch(`${API_V1_URL}/conversion`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...getAuthHeaders(),
          },
          body: JSON.stringify(body),
        });

        if (!response.ok) {
          const data = await response.json();
          await minDelay;

          if (response.status === 409) {
            setErrorMessage(
              "¡Ya participaste de esta promoción hoy! Te esperamos en tu próxima oportunidad.",
            );
            setShowError(true);
            trackEvent("kiosk_raffle_registration_conflict");
            endFlowTiming("conflict");
            return;
          }
          if (response.status === 404) {
            setErrorMessage(
              data.message || "Premio no disponible o no encontrado.",
            );
            setShowError(true);
            trackEvent("kiosk_raffle_registration_no_prize");
            endFlowTiming("no_prize");
            return;
          }
          if (response.status === 400) {
            setErrorMessage(data.message || "Error en los datos enviados.");
            setShowError(true);
            trackEvent("kiosk_raffle_registration_bad_request");
            endFlowTiming("bad_request");
            return;
          }
          setErrorMessage(
            data.message || "Error inesperado al procesar la promoción",
          );
          setShowError(true);
          trackEvent("kiosk_raffle_registration_error", {
            status: response.status,
          });
          endFlowTiming("error");
          return;
        }

        const data = await response.json();
        await minDelay;

        if (!data.ok) {
          setErrorMessage(
            data.message || "Error inesperado al procesar la promoción",
          );
          setShowError(true);
          trackEvent("kiosk_raffle_registration_error", {
            status: response.status,
          });
          endFlowTiming("error");
          return;
        }

        {
          const associatedCampaignId = Number(
            selectedRaffle.associatedCampaignId ?? 0,
          );
          if (
            associatedCampaignId > 0 &&
            associatedCampaignId !== Number(selectedRaffle.id)
          ) {
            try {
              const associatedPrizes =
                await fetchPrizesByCampaignId(associatedCampaignId, scannedUser.dni);
              const associatedPrize =
                associatedPrizes.find((prize) => prize.estado === "ACTIVO") ??
                associatedPrizes[0];
              if (associatedPrize) {
                const associatedBody = {
                  ...body,
                  id_premio: associatedPrize.id_premio,
                  id_campana: associatedCampaignId,
                  observacion: "Asistencia asociada desde terminal",
                };
                await fetch(`${API_V1_URL}/conversion`, {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json",
                    ...getAuthHeaders(),
                  },
                  body: JSON.stringify(associatedBody),
                });
              }
            } catch {
              // no-op: no bloquea el flujo principal de impresión
            }
          }

          setCreatedVoucher({
            id_conversion: data.data.id_conversion,
            descripcion_premio:
              data.data.premio || data.data.descripcion_premio,
            nombre_campana: selectedRaffle.title,
            n_documento: scannedUser.dni,
            nombre: scannedUser.firstName,
            apellido: scannedUser.lastName,
            qr_voucher: data.data.qr_voucher,
          });
          setCurrentScreen("SUCCESS_ENROLLMENT");
          debugFlow("registration_success", {
            conversionId: data.data.id_conversion,
          });
          trackEvent("kiosk_raffle_registration_success");
          endFlowTiming("success");
        }
      } catch (error) {
        console.error("Error confirmando registro:", error);
        setErrorMessage("Error de conexión al confirmar participación");
        setShowError(true);
        debugFlow("registration_error", { reason: "network" });
        trackEvent("kiosk_raffle_registration_network_error");
        endFlowTiming("network_error");
      } finally {
        isProcessingRef.current = false;
        setIsProcessingState(false);
      }
    },
    [endFlowTiming, scannedUser, selectedRaffle, scanRawData],
  );

  const handleOpenCampaignsV2 = useCallback(() => {
    if (!isAuthenticated) {
      setCurrentScreen("LOGIN");
      return;
    }
    if (!canStartEnrollment) return;
    setSelectedRaffle(null);
    setCurrentScreen("CAMPAIGNS_V2");
  }, [canStartEnrollment, isAuthenticated]);

  const handleStart = useCallback(() => {
    if (!isAuthenticated) {
      debugFlow("start_blocked_unauthenticated");
      setCurrentScreen("LOGIN");
      return;
    }
    if (!canStartEnrollment) {
      debugFlow("start_blocked_incomplete", {
        isScanned,
        hasAcceptedTerms,
        hasDni: Boolean(scannedUser?.dni?.trim()),
      });
      return;
    }
    setSelectedRaffle(null);
    setCurrentScreen("CHECKIN_SELECTION");
    debugFlow("start_unified_event_selection");
  }, [
    canStartEnrollment,
    hasAcceptedTerms,
    isAuthenticated,
    isScanned,
    scannedUser?.dni,
  ]);

  const handleCheckIn = useCallback(() => {
    if (!isAuthenticated) {
      setCurrentScreen("LOGIN");
      return;
    }
    setSelectedRaffle(null);
    setCurrentScreen("CHECKIN_SELECTION");
    debugFlow("open_unified_event_selection");
  }, [isAuthenticated]);

  const handleUpdateVipBalance = useCallback((updated: VipBalanceData) => {
    setPreloadedVipBalance(updated);
    setVipBalance(normalizeVipBalanceForHome(updated));
  }, []);

  const buildVipUnavailableBalance = useCallback((dni: string): VipBalanceData => ({
    level: "",
    points: 0,
    periodPoints: 0,
    dni,
    isMember: false,
  }), []);

  const handleOpenVipClub = useCallback(async () => {
    if (!isAuthenticated) {
      setCurrentScreen("LOGIN");
      return;
    }
    if (!scannedUser?.dni?.trim()) {
      setErrorMessage("¡Te damos la bienvenida al Club VIP! Para ingresar, primero necesitamos que escanees tu DNI.");
      setShowError(true);
      return;
    }

    setIsVipLoading(true);
    try {
      const normalizedDni = scannedUser.dni.trim();
      const balance = await fetchVipBalance(normalizedDni, {
        includeNonMember: true,
      });
      const resolvedBalance =
        balance ?? buildVipUnavailableBalance(normalizedDni);
      setPreloadedVipBalance(resolvedBalance);
      setVipBalance(normalizeVipBalanceForHome(resolvedBalance));
      setCurrentScreen("VIP_CLUB");
      trackEvent("kiosk_vip_club_opened");
    } catch (error) {
      console.error("[vip] Error al cargar balance previo:", error);
      const normalizedDni = scannedUser.dni.trim();
      const unavailableBalance = buildVipUnavailableBalance(normalizedDni);
      setPreloadedVipBalance(unavailableBalance);
      setVipBalance(normalizeVipBalanceForHome(unavailableBalance));
      setCurrentScreen("VIP_CLUB");
      trackEvent("kiosk_vip_club_opened");
    } finally {
      setIsVipLoading(false);
    }
  }, [
    isAuthenticated,
    scannedUser?.dni,
    fetchVipBalance,
    buildVipUnavailableBalance,
  ]);

  const handleCheckInSelect = useCallback(
    async (event: CheckInEvent) => {
      if (!isAuthenticated) {
        setCurrentScreen("LOGIN");
        return;
      }

      if (!scannedUser) {
        setErrorMessage("Primero debes escanear un DNI válido.");
        setShowError(true);
        return;
      }

      isProcessingRef.current = true;
      setIsProcessingState(true);
      setProcessingMessage("Confirmando Check-In");
      setCreatedVoucher(null);
      setSecondaryVoucher(null);
      setCompletionNotice(null);
      startFlowTiming("checkin");

      const minDelay = new Promise((resolve) => setTimeout(resolve, 1400));

      try {
        const createVoucherConversion = async (
          campaignId: number,
          campaignTitle: string,
          observacion: string,
        ) => {
          const prizes = await fetchPrizesByCampaignId(campaignId, scannedUser.dni);
          const activePrize =
            prizes.find((prize) => prize.estado === "ACTIVO") ?? prizes[0];

          if (!activePrize) {
            return {
              status: "no_prize" as const,
              message: "No hay premios disponibles.",
            };
          }
          
          const body = {
            id_premio: activePrize.id_premio,
            id_campana: campaignId,
            scan_dni: scanRawData || scannedUser.dni,
            n_documento: scannedUser.dni,
            observacion,
            tipo_documento: "DNI",
            apellido: scannedUser.lastName,
            nombre: scannedUser.firstName,
            genero: scannedUser.gender,
            fecha_nacimiento: scannedUser.birthDate,
            localidad: scannedUser.localidad || "",
            provincia: scannedUser.provincia || "",
            direccion: scannedUser.direccion || "",
            celular: scannedUser.phone || "",
            mail: scannedUser.email || "",
            id_usuario: getAuthUserId() ?? 429,
          };

          const response = await fetch(`${API_V1_URL}/conversion`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
              ...getAuthHeaders(),
            },
            body: JSON.stringify(body),
          });

          if (!response.ok) {
            const data = await response.json();

            if (response.status === 409) {
              return {
                status: "already_participated" as const,
                message:
                  data.message || "Ya participaste hoy en esta promoción.",
              };
            }

            return {
              status: "error" as const,
              message: data.message || "No se pudo generar la conversión.",
              responseStatus: response.status,
            };
          }

          const data = await response.json();

          if (!data.ok) {
            return {
              status: "error" as const,
              message: data.message || "No se pudo generar la conversión.",
              responseStatus: response.status,
            };
          }

          return {
            status: "success" as const,
            prizeId: activePrize.id_premio,
            voucher: {
              id_conversion: data.data.id_conversion,
              descripcion_premio:
                data.data.premio ||
                data.data.descripcion_premio ||
                activePrize.descripcion_premio,
              nombre_campana: campaignTitle,
              n_documento: scannedUser.dni,
              nombre: scannedUser.firstName,
              apellido: scannedUser.lastName,
              qr_voucher: data.data.qr_voucher,
            },
          };
        };

        const eventResult = await createVoucherConversion(
          event.campaignId,
          event.title,
          "Participación desde terminal - totem",
        );
        await minDelay;

        if (eventResult.status !== "success") {
          setErrorMessage(
            eventResult.message || "No se pudo confirmar el check-in.",
          );
          setShowError(true);
          debugFlow("checkin_failed", {
            status:
              "responseStatus" in eventResult
                ? eventResult.responseStatus
                : "local",
            eventCampaignId: event.campaignId,
          });
          trackEvent("kiosk_checkin_failed");
          endFlowTiming("failed");
          return;
        }

        const relatedCampaignId =
          Number(event.relatedCampaignId) > 0
            ? Number(event.relatedCampaignId)
            : Number(event.conversionCampaignId) > 0
              ? Number(event.conversionCampaignId)
              : null;

        let relatedResult:
          | { status: "success" | "already_participated" | "error" | "no_prize" }
          | null = null;
        if (relatedCampaignId && relatedCampaignId !== Number(event.campaignId)) {
          relatedResult = await createVoucherConversion(
            relatedCampaignId,
            event.title,
            "Participación asociada desde terminal - sin impresión",
          );
        }

        setCreatedVoucher(eventResult.voucher);
        setSecondaryVoucher(null);
        setCompletionNotice(
          relatedResult?.status === "success"
            ? "Inscripción confirmada en evento y promoción asociada."
            : "Inscripción confirmada.",
        );

        setCurrentScreen("SUCCESS_CHECKIN");
        debugFlow("checkin_success", {
          eventCampaignId: event.campaignId,
          relatedCampaignId,
          prizeId: eventResult.prizeId,
        });
        trackEvent("kiosk_checkin_success", {
          has_related_campaign: Boolean(event.relatedCampaignId),
          related_ticket_printed: false,
        });
        endFlowTiming("success");
        return;
      } catch (error) {
        console.error("Error confirmando check-in:", error);
        setErrorMessage("Error de conexión al confirmar check-in.");
        setShowError(true);
        debugFlow("checkin_error", {
          reason: "network",
          eventCampaignId: event.campaignId,
        });
        trackEvent("kiosk_checkin_network_error");
        endFlowTiming("network_error");
      } finally {
        isProcessingRef.current = false;
        setIsProcessingState(false);
      }
    },
    [endFlowTiming, isAuthenticated, scanRawData, scannedUser, startFlowTiming],
  );

  const handleEventRaffleSelect = useCallback(
    (raffle: Campaign) => {
      if (!isAuthenticated) {
        setCurrentScreen("LOGIN");
        return;
      }
      const associatedCampaignId = Number(
        (raffle as Campaign & { associatedCampaignId?: number | null })
          .associatedCampaignId ?? 0,
      );
      setSelectedRaffle({
        id: raffle.id,
        title: raffle.title,
        source: raffle.source,
        apiVersion: raffle.apiVersion,
        associatedCampaignId: associatedCampaignId > 0 ? associatedCampaignId : null,
      });
      setCurrentScreen("CONFIRMATION");
      debugFlow("event_raffle_selected", { raffleId: raffle.id });
      startFlowTiming("raffle");
    },
    [isAuthenticated, startFlowTiming],
  );

  const handleBackgroundCheckIn = useCallback(
    async (event: CheckInEvent) => {
      if (!isAuthenticated || !scannedUser) return;
      try {
        const associatedCampaignId =
          Number(event.relatedCampaignId) > 0
            ? Number(event.relatedCampaignId)
            : Number(event.conversionCampaignId) > 0
              ? Number(event.conversionCampaignId)
              : null;
        if (!associatedCampaignId) return;

        const prizes = await fetchPrizesByCampaignId(
          associatedCampaignId,
          scannedUser.dni,
        );
        const activePrize = prizes.find((prize) => prize.estado === "ACTIVO") ?? prizes[0];
        if (!activePrize) return;
        const body = {
          id_premio: activePrize.id_premio,
          id_campana: associatedCampaignId,
          scan_dni: scanRawData || scannedUser.dni,
          n_documento: scannedUser.dni,
          observacion: "Check-in en segundo plano desde terminal",
          tipo_documento: "DNI",
          apellido: scannedUser.lastName,
          nombre: scannedUser.firstName,
          genero: scannedUser.gender,
          fecha_nacimiento: scannedUser.birthDate,
          localidad: scannedUser.localidad || "",
          provincia: scannedUser.provincia || "",
          direccion: scannedUser.direccion || "",
          celular: scannedUser.phone || "",
          mail: scannedUser.email || "",
          id_usuario: getAuthUserId() ?? 429,
        };
        await fetch(`${API_V1_URL}/conversion`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...getAuthHeaders(),
          },
          body: JSON.stringify(body),
        });
      } catch {
        // Silent by design: background check-in must not affect UX flow.
      }
    },
    [isAuthenticated, scanRawData, scannedUser],
  );

  const handleLogin = useCallback(
    async (
      username: string,
      password: string,
    ): Promise<{ ok: boolean; message?: string }> => {
      try {
        const response = await fetch(`${API_V1_URL}/auth/login`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ usr: username, password }),
        });

        if (!response.ok) {
          const contentType = response.headers.get("content-type") || "";
          let data: {
            token?: string;
            message?: string;
          } = {};
          if (contentType.includes("application/json")) {
            data = await response.json();
          } else {
            const text = await response.text();
            try {
              data = JSON.parse(text);
            } catch {
              data = { message: text || `Error HTTP ${response.status}` };
            }
          }
          debugFlow("login_failed", { status: response.status });
          trackEvent("kiosk_login_failed", { status: response.status });
          return {
            ok: false,
            message: data.message || "Credenciales inválidas",
          };
        }

        const contentType = response.headers.get("content-type") || "";
        let data: {
          token?: string;
          message?: string;
          user?: {
            id?: number | string | null;
            nombre?: string | null;
            apellido?: string | null;
            usr?: string | null;
            legajo?: string | number | null;
          };
        } = {};
        if (contentType.includes("application/json")) {
          data = await response.json();
        } else {
          const text = await response.text();
          try {
            data = JSON.parse(text);
          } catch {
            data = { message: text || `Error HTTP ${response.status}` };
          }
        }

        if (!data.token) {
          debugFlow("login_failed", { status: response.status });
          trackEvent("kiosk_login_failed", { status: response.status });
          return {
            ok: false,
            message: data.message || "Credenciales inválidas",
          };
        }

        const user = data.user ?? null;
        const sessionUserName = String(
          user?.nombre ||
            [user?.nombre, user?.apellido].filter(Boolean).join(" ") ||
            user?.usr ||
            user?.legajo ||
            username,
        ).trim();

        setAuthSessionUserName(sessionUserName || null);
        setAuthUserName(sessionUserName);
        setAuthToken(data.token);
        setIsAuthenticated(true);
        setCurrentScreen("HOME");
        void syncTotemSession(user?.id ?? getAuthUserId());
        debugFlow("login_success");
        trackEvent("kiosk_login_success");
        return { ok: true };
      } catch (error) {
        console.error("Error en login:", error);
        debugFlow("login_error", { reason: "network" });
        trackEvent("kiosk_login_network_error");
        return { ok: false, message: "Error de conexión al iniciar sesión" };
      }
    },
    [syncTotemSession],
  );

  const handleLogout = useCallback(() => {
    updateQrMockFlow(null);
    setRecognizedScan(null);
    clearAuthToken();
    clearTotemSession();
    setAuthSessionUserName(null);
    setIsAuthenticated(true);
    setCurrentScreen("HOME");
    setSelectedRaffle(null);
    setIsScanned(false);
    setHasAcceptedTerms(false);
    setScannedUser(null);
    setVipBalance(null);
    setScanRawData("");
    setShowError(false);
    setShowHelp(false);
    scannedDniRef.current = null;
    isProcessingRef.current = false;
    setIsProcessingState(false);
    trackEvent("kiosk_logout");
    endFlowTiming("logout");
    refreshDomainInfo();
  }, [endFlowTiming, refreshDomainInfo, updateQrMockFlow]);

  useEffect(() => {
    if (!isAuthenticated) return;

    let buffer = "";
    const maxBufferLength = Math.max(SECRET_LOGOUT_WORD.length, 16);

    const handleSecretLogout = (event: KeyboardEvent) => {
      if (event.key.length !== 1) return;
      const char = event.key.toUpperCase();
      if (!/[A-Z]/.test(char)) return;

      buffer = `${buffer}${char}`.slice(-maxBufferLength);
      if (!buffer.endsWith(SECRET_LOGOUT_WORD)) return;

      buffer = "";
      handleLogout();
    };

    window.addEventListener("keydown", handleSecretLogout);
    return () => window.removeEventListener("keydown", handleSecretLogout);
  }, [handleLogout, isAuthenticated]);

  const handleAcceptTerms = useCallback(() => {
    debugFlow("terms_accepted", { hasDni: Boolean(scannedUser?.dni?.trim()) });
    setHasAcceptedTerms(true);
    trackEvent("kiosk_terms_accepted");
  }, [scannedUser?.dni]);

  const handleRejectTerms = useCallback(() => {
    debugFlow("terms_rejected");
    setIsScanned(false);
    setHasAcceptedTerms(false);
    setIsClientLookupPending(false);
    setScannedUser(null);
    setScanRawData("");
    scannedDniRef.current = null;
    trackEvent("kiosk_terms_rejected");
  }, []);

  const handleShowGoodbye = useCallback(() => {
    debugFlow("show_goodbye");
    setCurrentScreen("GOODBYE");
    trackEvent("kiosk_goodbye_shown");
  }, []);

  const handleClearScanData = useCallback(() => {
    updateQrMockFlow(null);
    pendingQrLocalRef.current = null;
    setQrTicketCheckIn(null);
    setRecognizedScan(null);
    debugFlow("scan_data_cleared");
    setIsScanned(false);
    setHasAcceptedTerms(false);
    setIsClientLookupPending(false);
    setScannedUser(null);
    setVipBalance(null);
    setPreloadedVipBalance(null);
    setScanRawData("");
    scannedDniRef.current = null;
    setSelectedRaffle(null);
    setCreatedVoucher(null);
    setSecondaryVoucher(null);
    setCompletionNotice(null);
    setVoucherData(null);
    setShowError(false);
    setShowHelp(false);
    setCurrentScreen("HOME");
    trackEvent("kiosk_scan_data_cleared");
    endFlowTiming("scan_data_cleared");
  }, [endFlowTiming, updateQrMockFlow]);

  return {
    qrMockFlow,
    qrTicketCheckIn,
    handleConfirmQrMock,
    handleConfirmQrTicketCheckIn,
    recognizedScan,
    closeRecognizedScan,
    createdVoucher,
    secondaryVoucher,
    completionNotice,
    currentScreen,
    errorMessage,
    hasAcceptedTerms,
    isProcessing: isProcessingState,
    isScanned,
    processingMessage,
    scannedUser,
    vipBalance,
    preloadedVipBalance,
    isVipLoading,
    isClientLookupPending,
    selectedRaffle,
    showError,
    showHelp,
    voucherData,
    setCurrentScreen,
    closeError: useCallback(() => setShowError(false), []),
    reportFlowError: handleClientApiError,
    beginProcessingOverlay,
    closeHelp: useCallback(() => setShowHelp(false), []),
    openHelp: useCallback(() => setShowHelp(true), []),
    handleAcceptTerms,
    handleBackToHome,
    handleCheckIn,
    handleCheckInSelect,
    handleConfirmRegistration,
    handleLogin,
    handleLogout,
    handleManualDniEntry,
    handleOpenVipClub,
    handleUpdateVipBalance,
    handleRaffleSelect: useCallback(
      (raffle: SelectedRaffle) => {
        if (!isAuthenticated) {
          setCurrentScreen("LOGIN");
          return;
        }
        setSelectedRaffle(raffle);
        setCurrentScreen("CONFIRMATION");
      },
      [isAuthenticated],
    ),
    handleEventRaffleSelect,
    handleBackgroundCheckIn,
    handleRejectTerms,
    handleShowGoodbye,
    handleClearScanData,
    clearQrAwaitingParticipantDni,
    handleOpenCampaignsV2,
    handleStart,
    secondsLeft: showSessionTimeoutPrompt ? undefined : secondsLeft,
    isLingering,
    showSessionTimeoutPrompt,
    sessionTimeoutPromptSecondsLeft,
    handleContinueSession,
    domainInfo,
  };
}
