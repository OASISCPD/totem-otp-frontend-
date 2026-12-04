import { initialSuccessState, successReducer } from "./success/successState";
import { isPhysicalTitoTicket } from "./success/voucherKind";
import { scheduleTimeout } from "../utils/scheduleTimeout";
import "./success/cashable.css";
import { startBrowserPrintJob } from "../utils/browserPrintJob";
import { CashablePrintStage } from "./success/CashablePrintStage";
import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import {
  CheckinStage,
  ConfettiLayer,
  EnrollmentStage,
  EnrollmentStageLandscape,
  type Particle,
  PrintInstructions,
  SuccessCloseButton,
  SuccessHeader,
  type TicketSizeVariant,
  VoucherTicketContent,
  type VoucherData,
} from "./success/SuccessScreenParts";

interface SuccessScreenProps {
  type: "enrollment" | "checkin";
  voucher?: VoucherData | null;
  secondaryVoucher?: VoucherData | null;
  noticeMessage?: string | null;
  simulatePrinting?: boolean;
  logoSrc: string;
  onDone: () => void;
  onShowGoodbye: () => void;
}

const CONFETTI_COLORS = ["#67005a", "#F8FAFC", "#10B981", "#EAB308"] as const;

function seededUnit(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

function buildConfettiParticles(count: number): Particle[] {
  return Array.from({ length: count }, (_, i) => {
    const leftRand = seededUnit(i + 1);
    const topRand = seededUnit(i + 101);
    const delayRand = seededUnit(i + 201);
    const durationRand = seededUnit(i + 301);
    const sizeRand = seededUnit(i + 401);
    const colorRand = seededUnit(i + 501);

    return {
      id: i,
      left: `${leftRand * 100}%`,
      top: `-${topRand * 20 + 5}%`,
      delay: `${delayRand * 3}s`,
      duration: `${2 + durationRand * 3}s`,
      size: `${5 + sizeRand * 10}px`,
      color: CONFETTI_COLORS[Math.floor(colorRand * CONFETTI_COLORS.length)],
    };
  });
}


const PRINT_QR_TIMEOUT_MS = 4500;
const PRINT_TRIGGER_DELAY_MS = 600;
const PRINT_COMPLETION_FALLBACK_MS = 1400;
const PRINT_EJECT_DURATION_MS = 1400;
const BETWEEN_PRINTS_DELAY_MS = 1800;
const LANDSCAPE_SUCCESS_QUERY = "(orientation: landscape) and (min-width: 1280px)";
const PORTRAIT_TICKET_WIDTH_MM = 80;
const LANDSCAPE_TICKET_WIDTH_MM = 55;

interface SuccessPrintEngineInput {
  simulatePrinting: boolean;
  type: "enrollment" | "checkin";
  voucher?: VoucherData | null;
  secondaryVoucher?: VoucherData | null;
  logoSrc: string;
  onDone: () => void;
}

function useSuccessPrintEngine({
  simulatePrinting,
  type,
  voucher,
  secondaryVoucher,
  logoSrc,
  onDone,
}: SuccessPrintEngineInput) {
  const [state, dispatch] = useReducer(successReducer, initialSuccessState);
  const [isLogoReady, setIsLogoReady] = useState(false);
  const [printError, setPrintError] = useState(false);
 /*  const isCashableTicket = voucher?.tipo_premio === "CASHABLE"; */
  const [isLandscapeSuccessLayout, setIsLandscapeSuccessLayout] = useState(false);
  const hasQueuedPrintRef = useRef(false);
  const cancelPrintTriggerRef = useRef<(() => void) | null>(null);
  const printingStartedAtRef = useRef<number | null>(null);
  const isPrintableFlow = Boolean(voucher);
  const hasTwoTickets = Boolean(voucher && secondaryVoucher);
  const printableVouchers = useMemo(
    () => [voucher, secondaryVoucher].filter(Boolean) as VoucherData[],
    [secondaryVoucher, voucher],
  );
  const shouldRunCountdown = !isPrintableFlow || state.printPhase === "revealed";
  const isTicketVisible =
    state.printPhase !== "preparing" &&
    state.printPhase !== "between" &&
    isLogoReady;
  const isCheckinDoublePrint = type === "checkin" && hasTwoTickets;
  const showDoublePrintToast =
    isCheckinDoublePrint && state.printPhase !== "revealed";
  const useLandscapePrintableLayout = isLandscapeSuccessLayout && isPrintableFlow;
  const ticketSizeVariant: TicketSizeVariant = isLandscapeSuccessLayout ? "compact" : "standard";
  const activePrintWidthMm = isLandscapeSuccessLayout
    ? LANDSCAPE_TICKET_WIDTH_MM
    : PORTRAIT_TICKET_WIDTH_MM;
  const ticketAnimationClass =
    state.printPhase === "printing1"
      ? "animate-print-eject-down"
      : state.printPhase === "printing2"
        ? "animate-print-eject-down-second"
        : "";

  const activeVoucher =
    state.printPhase === "printing2" || (state.printPhase === "revealed" && hasTwoTickets)
      ? secondaryVoucher
      : voucher;

  const printEjectDuration =
    isPhysicalTitoTicket(activeVoucher) || activeVoucher?.tipo_premio === "CASHABLE"
      ? 1900
      : PRINT_EJECT_DURATION_MS;

  const runPrintJob = useCallback((
    printingVoucher: VoucherData | null | undefined,
    onComplete: () => void,
  ) => {
    if (simulatePrinting || isPhysicalTitoTicket(printingVoucher)) {
      return scheduleTimeout(onComplete, printEjectDuration);
    }
    if (printingVoucher?.tipo_premio === "CASHABLE") {
      return startBrowserPrintJob({
        minDurationMs: printEjectDuration,
        fallbackMs: PRINT_COMPLETION_FALLBACK_MS,
        onComplete: () => onComplete(),
        onError: () => setPrintError(true),
      });
    }
    printingStartedAtRef.current = Date.now();
    window.print();

    let cancelReveal: (() => void) | undefined;

    const completePrinting = () => {
      const startedAt = printingStartedAtRef.current;
      const elapsed = startedAt ? Date.now() - startedAt : printEjectDuration;
      const remaining = Math.max(0, printEjectDuration - elapsed);

      cancelReveal?.();
      cancelReveal = scheduleTimeout(onComplete, remaining);
    };

    const cancelFallback = scheduleTimeout(completePrinting, PRINT_COMPLETION_FALLBACK_MS);

    const afterPrint = () => {
      cancelFallback();
      completePrinting();
    };

    window.addEventListener("afterprint", afterPrint, { once: true });
    return () => {
      cancelReveal?.();
      cancelFallback();
      window.removeEventListener("afterprint", afterPrint);
    };
  }, [printEjectDuration, simulatePrinting]);

  const retryPrint = useCallback(() => {
    hasQueuedPrintRef.current = false;
    setPrintError(false);
    dispatch({ type: "retryPrint" });
  }, []);

  const triggerPrintFlow = useCallback(() => {
    if (!isPrintableFlow || hasQueuedPrintRef.current) return;
    hasQueuedPrintRef.current = true;
    dispatch({ type: "qrReady" });
    cancelPrintTriggerRef.current = scheduleTimeout(() => {
      cancelPrintTriggerRef.current = null;
      dispatch({ type: "printRequested" });
    }, isPhysicalTitoTicket(voucher) || voucher?.tipo_premio === "CASHABLE"
      ? 120
      : PRINT_TRIGGER_DELAY_MS);
  }, [isPrintableFlow, voucher]);

  useEffect(() => {
    return () => {
      cancelPrintTriggerRef.current?.();
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;

    const mediaQuery = window.matchMedia(LANDSCAPE_SUCCESS_QUERY);
    const syncLayout = (matches: boolean) => {
      setIsLandscapeSuccessLayout(matches);
    };

    syncLayout(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      syncLayout(event.matches);
    };

    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;

    const pageStyleId = "success-screen-print-page";
    const layoutStyleId = "success-screen-print-width";

    let pageStyleElement = document.getElementById(pageStyleId) as HTMLStyleElement | null;
    let layoutStyleElement = document.getElementById(layoutStyleId) as HTMLStyleElement | null;

    if (!pageStyleElement) {
      pageStyleElement = document.createElement("style");
      pageStyleElement.id = pageStyleId;
      document.head.appendChild(pageStyleElement);
    }

    if (!layoutStyleElement) {
      layoutStyleElement = document.createElement("style");
      layoutStyleElement.id = layoutStyleId;
      layoutStyleElement.media = "print";
      document.head.appendChild(layoutStyleElement);
    }

    pageStyleElement.textContent = `
      @page {
        margin: 0;
        size: ${activePrintWidthMm}mm auto;
      }
    `;

    layoutStyleElement.textContent = `
      html,
      body,
      #root,
      .kiosk-container,
      .kiosk-page {
        width: ${activePrintWidthMm}mm !important;
      }

      .printable-ticket-layout {
        width: ${activePrintWidthMm}mm !important;
      }
    `;

    return () => {
      pageStyleElement?.remove();
      layoutStyleElement?.remove();
    };
  }, [activePrintWidthMm]);

  useEffect(() => {
    let isCancelled = false;
    const image = new Image();
    image.decoding = "sync";
    image.onload = () => {
      if (!isCancelled) setIsLogoReady(true);
    };
    image.onerror = () => {
      if (!isCancelled) setIsLogoReady(true);
    };
    image.src = logoSrc;

    return () => {
      isCancelled = true;
      image.onload = null;
      image.onerror = null;
    };
  }, [logoSrc]);

  useEffect(() => {
    if (!shouldRunCountdown) return;
    const timer = setInterval(() => dispatch({ type: "tick" }), 1000);
    return () => clearInterval(timer);
  }, [shouldRunCountdown]);

  useEffect(() => {
    if (state.timeLeft === 0) onDone();
  }, [state.timeLeft, onDone]);

  useEffect(() => {
    if (!isPrintableFlow || hasQueuedPrintRef.current || !isLogoReady) return;

    if (
      !voucher?.qr_voucher ||
      voucher.tipo_premio === "CASHABLE" ||
      isPhysicalTitoTicket(voucher)
    ) {
      triggerPrintFlow();
      return;
    }

    if (state.isQrReady) {
      const readyDelay = window.setTimeout(() => triggerPrintFlow(), 220);
      return () => window.clearTimeout(readyDelay);
    }

    const readyTimer = window.setTimeout(() => {
      triggerPrintFlow();
    }, PRINT_QR_TIMEOUT_MS);

    return () => {
      window.clearTimeout(readyTimer);
    };
  }, [
    isPrintableFlow,
    isLogoReady,
    state.isQrReady,
    triggerPrintFlow,
    voucher,
  ]);

  useEffect(() => {
    if (!isPrintableFlow || state.printPhase !== "printing1") return;
    return runPrintJob(voucher, () => dispatch({ type: "print1Completed" }));
  }, [isPrintableFlow, runPrintJob, state.printPhase, voucher]);

  useEffect(() => {
    if (!isPrintableFlow || state.printPhase !== "between") return;
    if (!hasTwoTickets) {
      dispatch({ type: "printCompleted" });
      return;
    }
    const timer = window.setTimeout(
      () => dispatch({ type: "print2Started" }),
      BETWEEN_PRINTS_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [hasTwoTickets, isPrintableFlow, state.printPhase]);

  useEffect(() => {
    if (!isPrintableFlow || state.printPhase !== "printing2") return;
    return runPrintJob(secondaryVoucher, () => dispatch({ type: "printCompleted" }));
  }, [isPrintableFlow, runPrintJob, state.printPhase, secondaryVoucher]);

  return {
    state,
    dispatch,
    isPrintableFlow,
    hasTwoTickets,
    printableVouchers,
    isTicketVisible,
    isCheckinDoublePrint,
    showDoublePrintToast,
    isLandscapeSuccessLayout,
    useLandscapePrintableLayout,
    ticketSizeVariant,
    ticketAnimationClass,
    activeVoucher,
    printError,
    retryPrint,
  };
}

interface PrintableTicketLayoutProps {
  voucher?: VoucherData | null;
  active: boolean;
  creationDate: string;
  creationTime: string;
  expirationDate: string;
  logoSrc: string;
  sizeVariant: TicketSizeVariant;
  onQrLoad?: () => void;
}

const PrintableTicketLayout: React.FC<PrintableTicketLayoutProps> = ({
  voucher,
  active,
  creationDate,
  creationTime,
  expirationDate,
  logoSrc,
  sizeVariant,
  onQrLoad,
}) => {
  if (!voucher) {
    return null;
  }

  return (
    <div
      className={`printable-ticket-layout${active ? " printable-ticket-layout--active" : " printable-ticket-layout--inactive"}`}
    >
      <VoucherTicketContent
        voucher={voucher}
        creationDate={creationDate}
        creationTime={creationTime}
        expirationDate={expirationDate}
        mode="print"
        logoSrc={logoSrc}
        sizeVariant={sizeVariant}
        onQrLoad={onQrLoad}
      />
    </div>
  );
};

interface SuccessNoticeMessageProps {
  noticeMessage?: string | null;
  isCheckinDoublePrint: boolean;
  useLandscapePrintableLayout: boolean;
}

const SuccessNoticeMessage: React.FC<SuccessNoticeMessageProps> = ({
  noticeMessage,
  isCheckinDoublePrint,
  useLandscapePrintableLayout,
}) => {
  if (!noticeMessage || isCheckinDoublePrint || useLandscapePrintableLayout) {
    return null;
  }

  return (
    <div
      className={`success-notice-message${isCheckinDoublePrint ? " success-notice-message--double-print" : ""}`}
    >
      {noticeMessage}
    </div>
  );
};

interface SuccessFlowStageProps {
  isPrinting: boolean;
  isPrintableFlow: boolean;
  isLandscapeSuccessLayout: boolean;
  isTicketVisible: boolean;
  activeVoucher?: VoucherData | null;
  creationDate: string;
  creationTime: string;
  expirationDate: string;
  logoSrc: string;
  ticketAnimationClass: string;
  ticketSizeVariant: TicketSizeVariant;
}

const SuccessFlowStage: React.FC<SuccessFlowStageProps> = ({
  isPrinting,
  isPrintableFlow,
  isLandscapeSuccessLayout,
  isTicketVisible,
  activeVoucher,
  creationDate,
  creationTime,
  expirationDate,
  logoSrc,
  ticketAnimationClass,
  ticketSizeVariant,
}) =>
  isPrintableFlow ? (
    activeVoucher?.tipo_premio === "CASHABLE" || isPhysicalTitoTicket(activeVoucher) ? (
      <div className="cashable-print-area"><CashablePrintStage voucher={activeVoucher!} isTicketVisible={isTicketVisible} isPrinting={isPrinting} creationDate={creationDate} creationTime={creationTime} expirationDate={expirationDate} logoSrc={logoSrc} /></div>
    ) : isLandscapeSuccessLayout ? (
      <EnrollmentStageLandscape
        isTicketVisible={isTicketVisible}
        voucher={activeVoucher}
        creationDate={creationDate}
        creationTime={creationTime}
        expirationDate={expirationDate}
        logoSrc={logoSrc}
        ticketAnimationClass={ticketAnimationClass}
        ticketSizeVariant={ticketSizeVariant}
      />
    ) : (
      <EnrollmentStage
        isTicketVisible={isTicketVisible}
        voucher={activeVoucher}
        creationDate={creationDate}
        creationTime={creationTime}
        expirationDate={expirationDate}
        logoSrc={logoSrc}
        ticketAnimationClass={ticketAnimationClass}
        ticketSizeVariant={ticketSizeVariant}
      />
    )
  ) : (
    <CheckinStage />
  );

export const SuccessScreen: React.FC<SuccessScreenProps> = ({
  type,
  voucher,
  secondaryVoucher,
  noticeMessage,
  simulatePrinting = false,
  logoSrc,
  onDone,
  onShowGoodbye,
}) => {
  const {
    state,
    dispatch,
    isPrintableFlow,
    hasTwoTickets,
    printableVouchers,
    isTicketVisible,
    isCheckinDoublePrint,
    showDoublePrintToast,
    isLandscapeSuccessLayout,
    useLandscapePrintableLayout,
    ticketSizeVariant,
    ticketAnimationClass,
    activeVoucher,
    printError,
    retryPrint,
  } = useSuccessPrintEngine({
    simulatePrinting,
    type,
    voucher,
    secondaryVoucher,
    logoSrc,
    onDone,
  });

  const particles = useMemo<Particle[]>(() => buildConfettiParticles(50), []);

  const cashableParticles = useMemo<Particle[]>(() => buildConfettiParticles(144).map((particle, index) => ({
    ...particle,
    color: ["var(--venue-primary, #991b2d)", "var(--venue-accent, #e5be72)", "#d7c9b4", "#ffffff"][index % 4],
    delay: `${index < 84 ? (index % 12) * .035 : .55 + (index % 12) * .035}s`,
    duration: `${2.8 + (index % 5) * .125}s`,
  })), []);


  const { creationDate, creationTime, expirationDate } = useMemo(() => {
    const source = voucher ?? secondaryVoucher;
    const printIso = source?.ticket_print_iso;
    const expIso = source?.ticket_expiration_iso;
    if (isPhysicalTitoTicket(source) && printIso) {
      const printed = new Date(printIso);
      const vigenciaMs = (source?.ticket_vigencia_days ?? 3) * 86_400_000;
      const expiry = expIso ? new Date(expIso) : new Date(printed.getTime() + vigenciaMs);
      if (!Number.isNaN(printed.getTime())) {
        return {
          creationDate: printed.toLocaleDateString("es-AR"),
          creationTime: printed.toLocaleTimeString("es-AR", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: false,
          }),
          expirationDate: Number.isNaN(expiry.getTime())
            ? "--/--/----"
            : expiry.toLocaleDateString("es-AR"),
        };
      }
    }
    const now = new Date();
    const expiry = new Date(now.getTime() + 86400000);
    return {
      creationDate: now.toLocaleDateString("es-AR"),
      creationTime: now.toLocaleTimeString("es-AR", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }),
      expirationDate: expiry.toLocaleDateString("es-AR"),
    };
  }, [secondaryVoucher, voucher]);

  const printTicket1Active =
    state.printPhase === "printing1" || state.printPhase === "between" || !hasTwoTickets;
  const printTicket2Active = state.printPhase === "printing2";

  return (
    <div className="kiosk-page success-page">
      {!isPhysicalTitoTicket(voucher) && (
        <PrintableTicketLayout
          voucher={voucher}
          active={printTicket1Active}
          creationDate={creationDate}
          creationTime={creationTime}
          expirationDate={expirationDate}
          logoSrc={logoSrc}
          sizeVariant={ticketSizeVariant}
          onQrLoad={() => dispatch({ type: "qrReady" })}
        />
      )}

      {!isPhysicalTitoTicket(secondaryVoucher) && (
        <PrintableTicketLayout
          voucher={secondaryVoucher}
          active={printTicket2Active}
          creationDate={creationDate}
          creationTime={creationTime}
          expirationDate={expirationDate}
          logoSrc={logoSrc}
          sizeVariant={ticketSizeVariant}
        />
      )}

      {voucher?.tipo_premio !== "CASHABLE" && !isPhysicalTitoTicket(voucher) && (
        <ConfettiLayer particles={particles} />
      )}
      {(voucher?.tipo_premio === "CASHABLE" || isPhysicalTitoTicket(voucher)) &&
        state.printPhase === "revealed" && (
        <div className="cashable-celebration" aria-hidden="true">
          <ConfettiLayer particles={cashableParticles} />
        </div>
      )}

      {showDoublePrintToast && (
        <div className="success-double-print-toast print:hidden animate-in fade-in slide-in-from-top-4 duration-500 transition-transform">
          <span className="success-double-print-toast__label">Impresión doble</span>
          <span className="success-double-print-toast__text">
            Asistencia + Evento. Retirá ambos tickets.
          </span>
        </div>
      )}

      <div
        className={`success-stage kiosk-success-stage pb-0${useLandscapePrintableLayout ? " success-stage--landscape-ticket" : ""}`}
      >
        {!useLandscapePrintableLayout && (
          <SuccessHeader
            type={type}
            printPhase={state.printPhase}
            ticketCount={printableVouchers.length}
            isCashableTicket={
              voucher?.tipo_premio === "CASHABLE" || isPhysicalTitoTicket(voucher)
            }
            printError={printError}
          />
        )}

        <SuccessNoticeMessage
          noticeMessage={noticeMessage}
          isCheckinDoublePrint={isCheckinDoublePrint}
          useLandscapePrintableLayout={useLandscapePrintableLayout}
        />

        <SuccessFlowStage
          isPrinting={!printError && (state.printPhase === "printing1" || state.printPhase === "printing2")}
          isPrintableFlow={isPrintableFlow}
          isLandscapeSuccessLayout={isLandscapeSuccessLayout}
          isTicketVisible={isTicketVisible}
          activeVoucher={activeVoucher}
          creationDate={creationDate}
          creationTime={creationTime}
          expirationDate={expirationDate}
          logoSrc={logoSrc}
          ticketAnimationClass={ticketAnimationClass}
          ticketSizeVariant={ticketSizeVariant}
        />

        {isPrintableFlow && !simulatePrinting && (
          <div
            className={`w-full flex justify-center px-4 mt-4 md:mt-6${
              activeVoucher?.tipo_premio === "CASHABLE" || isPhysicalTitoTicket(activeVoucher)
                ? " cashable-print-instructions"
                : ""
            }`}
          >
            <PrintInstructions isLandscape={isLandscapeSuccessLayout} />
          </div>
        )}

        {!useLandscapePrintableLayout && (
          <div className="mt-auto w-full flex justify-center px-4 pb-[calc(45px+env(safe-area-inset-bottom,0px))] md:pb-[calc(21px+env(safe-area-inset-bottom,0px))]">
            <SuccessCloseButton
              onDone={printError ? retryPrint : onDone}
              primaryActionLabel={printError ? "Reintentar impresión" : undefined}
              onShowGoodbye={onShowGoodbye}
              isLandscape={false}
              fixed={false}
              type={type}
              printPhase={state.printPhase}
              ticketCount={printableVouchers.length}
              participantName={voucher?.nombre}
              eventName={voucher?.nombre_campana}
              creationDate={creationDate}
              creationTime={creationTime}
            />
          </div>
        )}
      </div>

      {useLandscapePrintableLayout && (
        <SuccessCloseButton
          onDone={onDone}
          onShowGoodbye={onShowGoodbye}
          isLandscape
          type={type}
          printPhase={state.printPhase}
          ticketCount={printableVouchers.length}
          noticeMessage={!isCheckinDoublePrint ? noticeMessage : null}
          participantName={voucher?.nombre}
          eventName={voucher?.nombre_campana}
          creationDate={creationDate}
          creationTime={creationTime}
        />
      )}
    </div>
  );
};
