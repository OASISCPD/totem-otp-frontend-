import React, { useCallback, useEffect, useRef, useState } from "react";
import { ManualDniModal } from "../components/ManualDniModal";
import { ScanRequiredToast } from "../components/ScanRequiredToast";
import { TermsModal } from "../components/TermsModal";
import { TERMS_OF_SERVICE } from "../constants/termsContent";
import { type ClientData, type VipBalanceData } from "../hooks/useClientApi";
import { type AvailableDomainName } from "../utils/domainInfo";
import { Gen2PrinterDiagnosticModal } from "../components/Gen2PrinterDiagnosticModal";
import {
  runGen2PrinterDiagnostic,
  type Gen2PrinterDiagnosticReport,
} from "../services/gen2Printer";
import { ensureKioskSessionId } from "../utils/kioskSession";
/* import { isGen2TicketPrintingEnabled } from "../config/featureFlags"; */
import {
  isVipBalanceApiEnabledForSite,
  isVipClubEnabledForSite,
} from "../utils/vipAvailability";
import {
  HomeActionGroup,
  HomeHeader,
  HomeHeroScanCard,
  HomeScanAnimations,
  type ThemeMode,
} from "./home/HomeScreenParts";

interface HomeScreenProps {
  additionalActions?: React.ReactNode;
  onStart: () => void;
  onHelp: () => void;
  onClearScanData: () => void;
  onDevDomainChange?: (domainName: AvailableDomainName) => void;
  terminalId: string;
  systemLabel: string;
  flags: {
    isScanned: boolean;
    hasAcceptedTerms: boolean;
    isManualDniEntryEnabled: boolean;
    isVipLoading?: boolean;
    isClientLookupPending?: boolean;
    isLingering?: boolean;
  };
  onManualEntry: (dni: string) => Promise<boolean>;
  onOpenFidelityPromo: () => void;
  onOpenCampaignsAvailability: () => void;
  onOpenCampaignsV2: () => void;
  onOpenVipClub: () => void;
  onAcceptTerms: () => void;
  onRejectTerms: () => void;
  scannedUser: ClientData | null;
  vipBalance: VipBalanceData | null;
  domainName: string;
  theme: ThemeMode;
  onToggleTheme: () => void;
  secondsLeft?: number;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  additionalActions,
  onStart,
  onHelp,
  onClearScanData,
  onDevDomainChange,
  terminalId,
  systemLabel,
  flags: {
    isScanned,
    hasAcceptedTerms,
    isManualDniEntryEnabled,
    isVipLoading,
    isClientLookupPending,
    isLingering,
  },
  onManualEntry,
  onOpenFidelityPromo,
  onOpenCampaignsAvailability,
  onOpenCampaignsV2,
  onOpenVipClub,
  onAcceptTerms,
  onRejectTerms,
  scannedUser,
  vipBalance,
  domainName,
  theme,
  onToggleTheme,
  secondsLeft,
}) => {
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [isManualEntryUnlocked, setIsManualEntryUnlocked] = useState(false);
  const [showPrinterDiagnostic, setShowPrinterDiagnostic] = useState(false);
  const [printerDiagnosticRunning, setPrinterDiagnosticRunning] = useState(false);
  const [printerDiagnosticReport, setPrinterDiagnosticReport] =
    useState<Gen2PrinterDiagnosticReport | null>(null);
  const [printerDiagnosticError, setPrinterDiagnosticError] = useState<string | null>(null);
  const konamiBufferRef = useRef("");
  const isResolvingTermsRef = useRef(false);
  const [scanHintVisible, setScanHintVisible] = useState(false);
  const scanHintTimerRef = useRef<number | null>(null);
  const SCAN_HINT_MS = 2600;

  const showScanRequiredHint = useCallback(() => {
    if (isScanned) return;
    setScanHintVisible(true);
    if (scanHintTimerRef.current) {
      window.clearTimeout(scanHintTimerRef.current);
    }
    scanHintTimerRef.current = window.setTimeout(() => {
      setScanHintVisible(false);
      scanHintTimerRef.current = null;
    }, SCAN_HINT_MS);
  }, [isScanned]);

  useEffect(() => {
    return () => {
      if (scanHintTimerRef.current) {
        window.clearTimeout(scanHintTimerRef.current);
      }
    };
  }, []);

  const handleHomeIdleCapture = useCallback(
    (event: React.SyntheticEvent<HTMLDivElement>) => {
      if (isScanned) return;
      if (showTermsModal || showManualModal || showPrinterDiagnostic) return;
      const target = event.target as HTMLElement;
      if (target.closest("[data-scan-hint-ignore]")) return;
      if (target.closest(".home-action-btn")) return;
      showScanRequiredHint();
    },
    [
      isScanned,
      showManualModal,
      showPrinterDiagnostic,
      showScanRequiredHint,
      showTermsModal,
    ],
  );

  useEffect(() => {
    if (isScanned) {
      setScanHintVisible(false);
    }
  }, [isScanned]);
  const isDniOk = Boolean(isScanned && scannedUser?.dni?.trim());
  const hasExistingConversions = Number(scannedUser?.conversionsCount ?? 0) > 0;
  const shouldAutoPromptTerms =
    isDniOk &&
    !hasExistingConversions &&
    !hasAcceptedTerms &&
    !isClientLookupPending;
  const canStartEnrollment = Boolean(isDniOk && hasAcceptedTerms);
  const isManualEntryEnabled = isManualDniEntryEnabled || isManualEntryUnlocked;
  const isVipEnabled = isVipClubEnabledForSite();
  const isVipBalancePending =
    isVipEnabled &&
    isVipBalanceApiEnabledForSite() &&
    !vipBalance &&
    Boolean(isClientLookupPending);
  void onHelp;
  void terminalId;

  React.useEffect(() => {
    ensureKioskSessionId();
  }, []);

  React.useEffect(() => {
    if (
      shouldAutoPromptTerms &&
      !hasAcceptedTerms &&
      !showTermsModal &&
      !isResolvingTermsRef.current
    ) {
      const timer = window.setTimeout(() => {
        setShowTermsModal(true);
      }, 500);
      return () => window.clearTimeout(timer);
    }
  }, [hasAcceptedTerms, shouldAutoPromptTerms, showTermsModal]);

  React.useEffect(() => {
    if (hasAcceptedTerms && showTermsModal) {
      setShowTermsModal(false);
      isResolvingTermsRef.current = false;
    }
  }, [hasAcceptedTerms, showTermsModal]);

  React.useEffect(() => {
    const handleKonami = (event: KeyboardEvent) => {
      if (event.key.length !== 1) return;
      const char = event.key.toUpperCase();
      if (!/[A-Z]/.test(char)) return;

      const next = `${konamiBufferRef.current}${char}`.slice(-5);
      konamiBufferRef.current = next;

      if (next === "TOTEM") {
        setIsManualEntryUnlocked(true);
        setShowManualModal(true);
        konamiBufferRef.current = "";
      }
    };

    window.addEventListener("keydown", handleKonami);
    return () => window.removeEventListener("keydown", handleKonami);
  }, []);

  const handleOpenTerms = useCallback(() => {
    // Reopening the modal for reading should start from a clean local state.
    isResolvingTermsRef.current = false;
    setShowTermsModal(true);
  }, []);

  const handleAcceptTerms = useCallback(() => {
    setShowTermsModal(false);
    if (hasAcceptedTerms) {
      isResolvingTermsRef.current = false;
      return;
    }
    if (isResolvingTermsRef.current) return;
    isResolvingTermsRef.current = true;
    onAcceptTerms();
  }, [hasAcceptedTerms, onAcceptTerms]);

  const handleRejectTerms = useCallback(() => {
    if (isResolvingTermsRef.current) return;
    isResolvingTermsRef.current = true;
    setShowTermsModal(false);
    onRejectTerms();
  }, [onRejectTerms]);

  const runPrinterDiagnostic = useCallback(async () => {
    setPrinterDiagnosticRunning(true);
    setPrinterDiagnosticError(null);
    setPrinterDiagnosticReport(null);
    try {
      const report = await runGen2PrinterDiagnostic();
      setPrinterDiagnosticReport(report);
    } catch (error) {
      setPrinterDiagnosticError(
        error instanceof Error ? error.message : "No se pudo completar el diagnóstico.",
      );
    } finally {
      setPrinterDiagnosticRunning(false);
    }
  }, []);

/*   const handleOpenPrinterDiagnostic = useCallback(() => {
    setShowPrinterDiagnostic(true);
    void runPrinterDiagnostic();
  }, [runPrinterDiagnostic]);

  const showGen2PrinterTest = isGen2TicketPrintingEnabled();
 */
  return (
    <div
      className={`kiosk-page home-page${additionalActions ? " !overflow-y-auto" : ""}`}
      onClickCapture={handleHomeIdleCapture}
      onKeyDownCapture={(event) => {
        if (event.key === "Enter" || event.key === " ") handleHomeIdleCapture(event);
      }}
    >
      <ScanRequiredToast visible={scanHintVisible} />
      <div data-scan-hint-ignore>
        <HomeHeader
          theme={theme}
          onToggleTheme={onToggleTheme}
          onClearScanData={onClearScanData}
          hasScanData={isScanned}
          secondsLeft={secondsLeft}
          isLingering={isLingering}
          hasAcceptedTerms={canStartEnrollment}
          domainName={domainName}
          onDevDomainChange={onDevDomainChange}
        />
      </div>

      <div className="relative z-10 flex-1 flex flex-col min-h-0 px-4 md:px-0 xl:pb-6 gap-4 md:gap-6">
     {/*    {showGen2PrinterTest && (
          <div className="relative z-20 shrink-0" data-scan-hint-ignore>
            <button
              type="button"
              onClick={handleOpenPrinterDiagnostic}
              className="w-full rounded-2xl border border-amber-400/35 bg-amber-500/10 px-4 py-2.5 text-center text-base font-semibold text-amber-200 transition hover:border-amber-400/55 hover:bg-amber-500/15"
            >
              Test ticketera
            </button>
          </div>
        )} */}
        <HomeHeroScanCard
          isScanned={isScanned}
          isDniOk={isDniOk}
          scannedUser={scannedUser}
          vipBalance={vipBalance}
          isVipEnabled={isVipEnabled}
          isVipBalancePending={isVipBalancePending}
        />
        <HomeActionGroup
          onStart={onStart}
          onOpenTerms={handleOpenTerms}
          onOpenFidelityPromo={onOpenFidelityPromo}
          onOpenCampaignsAvailability={onOpenCampaignsAvailability}
          onOpenCampaignsV2={onOpenCampaignsV2}
          onOpenVipClub={onOpenVipClub}
          onScanRequired={showScanRequiredHint}
          isVipLoading={isVipLoading}
          isDniOk={isDniOk}
          enrollmentReady={canStartEnrollment}
          vipState={!isVipEnabled ? "hidden" : isDniOk ? "ready" : "disabled"}
          theme={theme}
          vipBalance={vipBalance}
        />
        {additionalActions}
      </div>

      {/* Footer temporalmente oculto (estado + ayuda) */}
      {/* <HomeFooter
        terminalId={terminalId}
        onHelp={onHelp}
        terminalOk={terminalOk}
        internetOk={internetOk}
      /> */}
      <HomeScanAnimations />

      <TermsModal
        isOpen={showTermsModal}
        title={TERMS_OF_SERVICE.title}
        content={TERMS_OF_SERVICE.content}
        onAccept={handleAcceptTerms}
        onReject={handleRejectTerms}
      />

      {isManualEntryEnabled && (
        <ManualDniModal
          isOpen={showManualModal}
          onClose={() => setShowManualModal(false)}
          onSubmit={onManualEntry}
          systemLabel={systemLabel}
        />
      )}

      <Gen2PrinterDiagnosticModal
        isOpen={showPrinterDiagnostic}
        isRunning={printerDiagnosticRunning}
        report={printerDiagnosticReport}
        errorMessage={printerDiagnosticError}
        onClose={() => setShowPrinterDiagnostic(false)}
        onRunAgain={() => void runPrinterDiagnostic()}
      />
    </div>
  );
};




