import { useEffect } from "react";
import { FaIdCard } from "react-icons/fa6";
import { AppScreenContent } from "./components/AppScreenContent";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { ErrorModal } from "./components/ErrorModal";
import { ScanRecognitionModal } from "./components/ScanRecognitionModal";
import { QrMockFlowScreen } from "./screens/QrMockFlowScreen";
import { QrTicketCheckInScreen } from "./screens/QrTicketCheckInScreen";
import { HelpModal } from "./components/HelpModal";
import { SessionTimeoutModal } from "./components/SessionTimeoutModal";
import { StatusLoader } from "./components/StatusLoader";
import { useAppAutoReload } from "./hooks/useAppAutoReload";
import { useAppTheme } from "./hooks/useAppTheme";
import { useImagePreload } from "./hooks/useImagePreload";
import { useKioskController } from "./hooks/useKioskController";
import {
  isDevDomainSwitcherEnabled,
  setDevDomainOverride,
  type AvailableDomainName,
} from "./utils/domainInfo";
const OUT_OF_SERVICE_MODE = false;

function App() {
  const { theme, setTheme } = useAppTheme();
  useAppAutoReload();

  const {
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
    isProcessing,
    isScanned,
    processingMessage,
    scannedUser,
    vipBalance,
    selectedRaffle,
    showError,
    showHelp,
    voucherData,
    setCurrentScreen,
    closeError,
    reportFlowError,
    beginProcessingOverlay,
    closeHelp,
    openHelp,
    handleAcceptTerms,
    handleBackToHome,
    handleCheckInSelect,
    handleConfirmRegistration,
    handleLogin,
    handleClearScanData,
    clearQrAwaitingParticipantDni,
    handleManualDniEntry,
    handleEventRaffleSelect,
    handleBackgroundCheckIn,
    handleOpenVipClub,
    handleUpdateVipBalance,
    handleRaffleSelect,
    handleRejectTerms,
    handleShowGoodbye,
    handleOpenCampaignsV2,
    handleStart,
    secondsLeft,
    isLingering,
    isVipLoading,
    isClientLookupPending,
    preloadedVipBalance,
    showSessionTimeoutPrompt,
    sessionTimeoutPromptSecondsLeft,
    handleContinueSession,
    domainInfo,
  } = useKioskController();

  useImagePreload(domainInfo.logoSrc);

  const toggleTheme = () => {
    setTheme((prevTheme) => (prevTheme === "dark" ? "light" : "dark"));
  };

  const handleDevDomainChange = (domainName: AvailableDomainName) => {
    if (!isDevDomainSwitcherEnabled()) return;
    setDevDomainOverride(domainName);
    window.location.reload();
  };

  useImagePreload(domainInfo.logoSrc, {
    eager: isProcessing || currentScreen === "SUCCESS_ENROLLMENT",
  });

  useEffect(() => {
    const favicon =
      document.querySelector("link[rel='icon']") ??
      (() => {
        const link = document.createElement("link");
        link.rel = "icon";
        document.head.appendChild(link);
        return link;
      })();
    favicon.setAttribute("href", domainInfo.faviconSrc);
  }, [domainInfo.faviconSrc]);

  useEffect(() => {
    document.title = domainInfo.pageTitle;
  }, [domainInfo.pageTitle]);

  return (
    <div className={`kiosk-container theme-${theme} brand-${domainInfo.brandVariant}`}>
      <ErrorBoundary>
        <div className="relative z-10 h-full flex flex-col">
          <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none -z-0">
            <div className="app-bg-orb app-bg-orb--top absolute top-[-10%] right-[-10%] w-[150%] aspect-square rounded-full blur-[100px]"></div>
            <div className="app-bg-orb app-bg-orb--bottom absolute bottom-[-10%] left-[-10%] w-[120%] aspect-square rounded-full blur-[90px]"></div>
          </div>

          <main className="flex-1 h-full flex flex-col min-h-0 relative z-10 overflow-hidden">
            {currentScreen === "QR_TICKET_CHECKIN" && qrTicketCheckIn ? (
              <QrTicketCheckInScreen
                session={qrTicketCheckIn}
                participantName={`${scannedUser?.firstName || ""} ${scannedUser?.lastName || ""}`.trim()}
                participantDni={scannedUser?.dni}
                onConfirm={handleConfirmQrTicketCheckIn}
                onCancel={handleBackToHome}
                onClearScanData={handleClearScanData}
                hasScanData={isScanned}
                secondsLeft={secondsLeft}
                isLingering={isLingering}
              />
            ) : currentScreen === "QR_MOCK_FLOW" && qrMockFlow ? (
              <QrMockFlowScreen
                flow={qrMockFlow}
                participantName={`${scannedUser?.firstName || ""} ${scannedUser?.lastName || ""}`}
                onConfirm={handleConfirmQrMock}
                onClose={handleClearScanData}
                secondsLeft={secondsLeft}
                isLingering={isLingering}
              />
            ) : (
              <AppScreenContent
              currentScreen={currentScreen}
              createdVoucher={createdVoucher}
              secondaryVoucher={secondaryVoucher}
              completionNotice={completionNotice}
              sessionFlags={{
                hasAcceptedTerms,
                isLingering,
                isScanned,
                isVipLoading,
                isClientLookupPending,
              }}
              scannedUser={scannedUser}
              vipBalance={vipBalance}
              preloadedVipBalance={preloadedVipBalance}
              onUpdateVipBalance={handleUpdateVipBalance}
              secondsLeft={secondsLeft}
              selectedRaffle={selectedRaffle}
              brandName={domainInfo.brandName}
              domainName={domainInfo.domainName}
              systemLabel={domainInfo.systemLabel}
              theme={theme}
              terminalId={domainInfo.terminalId}
              totemId={domainInfo.totemId}
              voucherData={voucherData}
              brandTicketLogoSrc={domainInfo.ticketLogoSrc}
            onAcceptTerms={handleAcceptTerms}
              onBackToHome={handleBackToHome}
              onCheckInSelect={handleCheckInSelect}
              onConfirmRegistration={handleConfirmRegistration}
              onReportFlowError={reportFlowError}
              onBeginProcessing={beginProcessingOverlay}
              onHelp={openHelp}
              onLogin={handleLogin}
              onClearScanData={handleClearScanData}
              onDevDomainChange={handleDevDomainChange}
              onShowGoodbye={handleShowGoodbye}
              onManualEntry={handleManualDniEntry}
              onOpenFidelityPromo={() => setCurrentScreen("FIDELITY_PROMO")}
              onOpenCampaignsAvailability={() =>
                setCurrentScreen("CAMPAIGNS_AVAILABILITY")
              }
              onOpenCampaignsV2={handleOpenCampaignsV2}
              onOpenVipClub={handleOpenVipClub}
              onEventRaffleSelect={handleEventRaffleSelect}
              onBackgroundCheckIn={handleBackgroundCheckIn}
              onRaffleSelect={handleRaffleSelect}
              onRejectTerms={handleRejectTerms}
              onSetCurrentScreen={setCurrentScreen}
              onStart={handleStart}
              onToggleTheme={toggleTheme}
              onClearQrAwaitingParticipantDni={clearQrAwaitingParticipantDni}
            />
            )}
          </main>

          <div
            className="home-sticky-brand screen-only pointer-events-none"
            aria-label={domainInfo.brandName}
          >
            <img
              src={domainInfo.logoSrc}
              alt={domainInfo.brandName}
              className="home-sticky-brand__img"
              loading="eager"
              decoding="async"
            />
          </div>
        </div>

        {recognizedScan && <ScanRecognitionModal scan={recognizedScan} onClose={closeRecognizedScan} />}

        <ErrorModal
          isOpen={showError}
          message={errorMessage}
          onRetry={closeError}
          onBackToHome={handleBackToHome}
        />

        <HelpModal
          isOpen={showHelp}
          onClose={closeHelp}
          terminalId={domainInfo.terminalId}
        />

        <SessionTimeoutModal
          isOpen={showSessionTimeoutPrompt}
          secondsLeft={sessionTimeoutPromptSecondsLeft}
          onContinue={handleContinueSession}
        />

        {isProcessing && (
          <div className="processing-overlay fixed inset-0 z-[200] flex items-center justify-center animate-in fade-in duration-500 transition-opacity">
            <StatusLoader
              overlay
              size="large"
              icon={<FaIdCard className="status-loader__icon" />}
              title={processingMessage}
              subtitle={domainInfo.systemLabel}
              showProgress={false}
              className="processing-status-loader"
            />
          </div>
        )}

        {OUT_OF_SERVICE_MODE && (
          <div
            className={`fixed inset-0 z-[999] flex items-center justify-center backdrop-blur-[7px] ${
              theme === "light"
                ? "bg-slate-100/78"
                : "bg-[#090d14]/72"
            }`}
          >
            <div className="kiosk-out-of-service-panel animate-page-show">
              <h2 className="text-6xl font-black uppercase tracking-[0.12em] leading-[0.95]">
                Fuera de servicio
              </h2>
              <p className="mt-5 text-2xl font-semibold leading-snug text-slate-700/95">
                Estamos realizando tareas temporales de mantenimiento.
                <br />
                Por favor, intenta nuevamente en unos minutos.
              </p>
            </div>
          </div>
        )}
      </ErrorBoundary>
    </div>
  );
}

export default App;
