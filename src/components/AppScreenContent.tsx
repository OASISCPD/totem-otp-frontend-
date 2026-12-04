import type { ComponentType } from "react";
import { ConfirmationScreen } from "../screens/ConfirmationScreen";
import { FidelityPromoScreen } from "../screens/FidelityPromoScreen";
import { SelectionScreen } from "../screens/SelectionScreen";
import { HomeScreen } from "../screens/HomeScreen";
import { LoginScreen } from "../screens/LoginScreen";
import { RaffleSelectionScreen } from "../screens/RaffleSelectionScreen";
import { SuccessScreen } from "../screens/SuccessScreen";
import { VipClubScreen } from "../screens/VipClubScreen";
import { CampaignsAvailabilityScreen } from "../screens/CampaignsAvailabilityScreen";
import { VoucherInfoScreen } from "../screens/VoucherInfoScreen";
import { GoodbyeScreen } from "../screens/GoodbyeScreen";
import type { Campaign } from "../hooks/useCampaignData";
import { isVipSignupQrEnabled } from "../config/featureFlags";
import { isVipClubEnabledForSite } from "../utils/vipAvailability";
import type {
  ClientData,
  VoucherData,
  VipBalanceData,
} from "../hooks/useClientApi";
import type { AvailableDomainName } from "../utils/domainInfo";
import type {
  AppState,
  CreatedVoucher,
  SelectedRaffle,
} from "../hooks/useKioskController";
import type { CheckInEvent } from "../hooks/useEventData";
import type { AppTheme } from "../hooks/useAppTheme";

const ENABLE_MANUAL_DNI_ENTRY = false;

interface AppScreenContentProps {
  currentScreen: AppState;
  createdVoucher: CreatedVoucher | null;
  secondaryVoucher: CreatedVoucher | null;
  completionNotice: string | null;
  sessionFlags: {
    hasAcceptedTerms: boolean;
    isLingering: boolean;
    isScanned: boolean;
    isVipLoading?: boolean;
    isClientLookupPending?: boolean;
  };
  scannedUser: ClientData | null;
  vipBalance: VipBalanceData | null;
  preloadedVipBalance?: VipBalanceData | null;
  onUpdateVipBalance?: (updated: VipBalanceData) => void;
  secondsLeft?: number;
  selectedRaffle: SelectedRaffle | null;
  brandName: string;
  domainName: string;
  systemLabel: string;
  terminalId: string;
  totemId: number;
  theme: AppTheme;
  voucherData: VoucherData | null;
  brandTicketLogoSrc: string;
  onAcceptTerms: () => void;
  onBackToHome: () => void;
  onCheckInSelect: (event: CheckInEvent) => void;
  onConfirmRegistration: (prizeIds: number[], ticketPrizeIds: number[]) => void;
  onReportFlowError: (message: string) => void;
  onBeginProcessing?: (message?: string) => void;
  onHelp: () => void;
  onLogin: (
    username: string,
    password: string,
  ) => Promise<{
    ok: boolean;
    message?: string;
  }>;
  onClearScanData: () => void;
  onDevDomainChange?: (domainName: AvailableDomainName) => void;
  onShowGoodbye: () => void;
  onManualEntry: (manualDni: string) => Promise<boolean>;
  onEventRaffleSelect: (raffle: Campaign) => void;
  onBackgroundCheckIn: (event: CheckInEvent) => void;
  onOpenFidelityPromo: () => void;
  onOpenCampaignsAvailability: () => void;
  onOpenCampaignsV2: () => void;
  onOpenVipClub: () => void;
  onRaffleSelect: (raffle: Campaign) => void;
  onRejectTerms: () => void;
  onSetCurrentScreen: (screen: AppState) => void;
  onStart: () => void;
  onToggleTheme: () => void;
  onClearQrAwaitingParticipantDni?: () => void;
}

function getUserName(scannedUser: ClientData | null) {
  return scannedUser
    ? `${scannedUser.firstName} ${scannedUser.lastName}`
    : "Usuario";
}

type GoodbyeBranchProps = Pick<
  AppScreenContentProps,
  | "scannedUser"
  | "selectedRaffle"
  | "createdVoucher"
  | "vipBalance"
  | "brandTicketLogoSrc"
  | "brandName"
  | "onClearScanData"
>;

function GoodbyeBranch({
  scannedUser,
  selectedRaffle,
  createdVoucher,
  vipBalance,
  brandTicketLogoSrc,
  brandName,
  onClearScanData,
}: GoodbyeBranchProps) {
  const participantName = scannedUser?.firstName || "Usuario";
  const eventTitle =
    selectedRaffle?.title ||
    createdVoucher?.nombre_campana ||
    createdVoucher?.descripcion_premio ||
    "Sorteo";

  return (
    <div
      key="goodbye"
      className="flex-1 h-full flex flex-col min-h-0 animate-page-show"
    >
      <GoodbyeScreen
        participantName={participantName}
        eventTitle={eventTitle}
        vipPoints={vipBalance?.points}
        isVipEnabled={isVipClubEnabledForSite()}
        logoSrc={brandTicketLogoSrc}
        brandName={brandName}
        onClearScanData={onClearScanData}
      />
    </div>
  );
}

type ConfirmationBranchProps = Pick<
  AppScreenContentProps,
  | "selectedRaffle"
  | "scannedUser"
  | "onClearScanData"
  | "secondsLeft"
  | "onConfirmRegistration"
  | "onReportFlowError"
  | "onBeginProcessing"
  | "onSetCurrentScreen"
  | "onBackToHome"
  | "onClearQrAwaitingParticipantDni"
> & {
  isScanned: boolean;
  isLingering: boolean;
};

function ConfirmationBranch({
  selectedRaffle,
  scannedUser,
  onClearScanData,
  secondsLeft,
  isLingering,
  isScanned,
  onConfirmRegistration,
  onReportFlowError,
  onBeginProcessing,
  onSetCurrentScreen,
  onBackToHome,
  onClearQrAwaitingParticipantDni,
}: ConfirmationBranchProps) {
  if (!selectedRaffle) return null;

  return (
    <div
      key="confirmation"
      className="flex-1 h-full flex flex-col min-h-0 animate-page-show"
    >
      <ConfirmationScreen
        participantName={getUserName(scannedUser)}
        participantDni={scannedUser?.dni ?? ""}
        campaignId={selectedRaffle.id}
        raffleTitle={selectedRaffle.title}
        qrLocalPrize={selectedRaffle.qrLocalPrize ?? null}
        qrAccionWebCode={selectedRaffle.qrAccionWebCode ?? null}
        webBeneficiaryName={selectedRaffle.webBeneficiaryName}
        awaitingParticipantDni={Boolean(selectedRaffle.awaitingParticipantDni)}
        onQrCampaignBlockedWithoutParticipant={onClearQrAwaitingParticipantDni}
        cashable={selectedRaffle.source === "cashable"}
        onClearScanData={onClearScanData}
        hasScanData={isScanned}
        secondsLeft={secondsLeft}
        isLingering={isLingering}
        onConfirm={onConfirmRegistration}
        onReportFlowError={onReportFlowError}
        onBeginProcessing={onBeginProcessing}
        onCancel={() => {
          if (selectedRaffle.fromQrLocal || selectedRaffle.fromQrWeb) {
            onBackToHome();
            return;
          }
          if (selectedRaffle.apiVersion === "v2") {
            onSetCurrentScreen("CAMPAIGNS_V2");
            return;
          }
          onSetCurrentScreen(
            selectedRaffle.source === "cashable"
              ? "CAMPAIGNS_AVAILABILITY"
              : "CHECKIN_SELECTION",
          );
        }}
      />
    </div>
  );
}

type LoginBranchProps = Pick<AppScreenContentProps, "brandName" | "onLogin">;

function LoginBranch({ brandName, onLogin }: LoginBranchProps) {
  return (
    <div
      key="login"
      className="flex-1 h-full flex flex-col min-h-0 animate-page-show"
    >
      <LoginScreen brandName={brandName} onLogin={onLogin} />
    </div>
  );
}

function HomeScreenBranch({
  sessionFlags: {
    hasAcceptedTerms,
    isLingering,
    isScanned,
    isVipLoading,
    isClientLookupPending,
  },
  scannedUser,
  vipBalance,
  secondsLeft,
  domainName,
  systemLabel,
  terminalId,
  theme,
  onAcceptTerms,
  onHelp,
  onClearScanData,
  onDevDomainChange,
  onManualEntry,
  onOpenFidelityPromo,
  onOpenCampaignsAvailability,
  onOpenCampaignsV2,
  onOpenVipClub,
  onRejectTerms,
  onStart,
  onToggleTheme,
}: AppScreenContentProps) {
  const scanKey = scannedUser?.dni || "no-scan";
  return (
    <HomeScreen
      key={scanKey}
      onStart={onStart}
      onHelp={onHelp}
      terminalId={terminalId}
      onDevDomainChange={onDevDomainChange}
      systemLabel={systemLabel}
      flags={{
        isScanned,
        hasAcceptedTerms,
        isManualDniEntryEnabled: ENABLE_MANUAL_DNI_ENTRY,
        isVipLoading,
        isClientLookupPending,
        isLingering,
      }}
      onManualEntry={onManualEntry}
      onOpenVipClub={onOpenVipClub}
      onOpenFidelityPromo={onOpenFidelityPromo}
      onOpenCampaignsAvailability={onOpenCampaignsAvailability}
      onOpenCampaignsV2={onOpenCampaignsV2}
      onClearScanData={onClearScanData}
      onAcceptTerms={onAcceptTerms}
      onRejectTerms={onRejectTerms}
      scannedUser={scannedUser}
      vipBalance={vipBalance}
      domainName={domainName}
      theme={theme}
      secondsLeft={secondsLeft}
      onToggleTheme={onToggleTheme}
    />
  );
}

function VipClubScreenBranch({
  sessionFlags: { isLingering, isScanned },
  scannedUser,
  preloadedVipBalance,
  onUpdateVipBalance,
  secondsLeft,
  totemId,
  theme,
  onBackToHome,
  onClearScanData,
  onSetCurrentScreen,
}: AppScreenContentProps) {
  const scannedDni = scannedUser?.dni || "";
  return (
    <div
      key="vip-club"
      className="flex-1 h-full flex flex-col min-h-0 animate-page-show"
    >
      <VipClubScreen
        userName={getUserName(scannedUser)}
        userDni={scannedDni}
        totemId={totemId}
        onBack={onBackToHome}
        onOpenPromotions={() => onSetCurrentScreen("CHECKIN_SELECTION")}
        onClearScanData={onClearScanData}
        hasScanData={isScanned}
        secondsLeft={secondsLeft}
        isLingering={isLingering}
        theme={theme}
        vipBalance={preloadedVipBalance}
        onUpdateVipBalance={onUpdateVipBalance}
        qrEnabledVip={isVipSignupQrEnabled()}
      />
    </div>
  );
}

function FidelityPromoScreenBranch({
  sessionFlags: { isLingering },
  scannedUser,
  secondsLeft,
  onBackToHome,
}: AppScreenContentProps) {
  const scanKey = scannedUser?.dni || "no-scan";
  const scannedDni = scannedUser?.dni || "";
  return (
    <div
      key="fidelity-promo"
      className="flex-1 h-full flex flex-col min-h-0 animate-page-show"
    >
      <FidelityPromoScreen
        key={scanKey}
        onBack={onBackToHome}
        onDone={onBackToHome}
        userDni={scannedDni}
        secondsLeft={secondsLeft}
        isLingering={isLingering}
      />
    </div>
  );
}

function CampaignsV2ScreenBranch({
  sessionFlags: { isLingering, isScanned },
  scannedUser,
  secondsLeft,
  onBackToHome,
  onClearScanData,
  onEventRaffleSelect,
}: AppScreenContentProps) {
  const scannedDni = scannedUser?.dni || "";
  return (
    <div
      key="campaigns-v2"
      className="flex-1 h-full flex flex-col min-h-0 animate-page-show"
    >
      <CampaignsAvailabilityScreen
        apiVersion="v2"
        onSelect={(campana) =>
          onEventRaffleSelect({
            id: String(campana.id_campana),
            title: campana.nombre_campana.trim(),
            subtitle: campana.detalle_campana,
            image: "",
            source: "cashable",
            apiVersion: "v2",
          })
        }
        userName={getUserName(scannedUser)}
        userDni={scannedDni}
        onBack={onBackToHome}
        onClearScanData={onClearScanData}
        hasScanData={isScanned}
        secondsLeft={secondsLeft}
        isLingering={isLingering}
      />
    </div>
  );
}

function CampaignsAvailabilityScreenBranch({
  sessionFlags: { isLingering, isScanned },
  scannedUser,
  secondsLeft,
  onBackToHome,
  onClearScanData,
  onEventRaffleSelect,
}: AppScreenContentProps) {
  const scannedDni = scannedUser?.dni || "";
  return (
    <div
      key="campaigns-availability"
      className="flex-1 h-full flex flex-col min-h-0 animate-page-show"
    >
      <CampaignsAvailabilityScreen
        onSelect={(campana) =>
          onEventRaffleSelect({
            id: String(campana.id_campana),
            title: campana.nombre_campana.trim(),
            subtitle: campana.detalle_campana,
            image: "",
            source: "cashable",
          })
        }
        userName={getUserName(scannedUser)}
        userDni={scannedDni}
        onBack={onBackToHome}
        onClearScanData={onClearScanData}
        hasScanData={isScanned}
        secondsLeft={secondsLeft}
        isLingering={isLingering}
      />
    </div>
  );
}

function LoginScreenBranch({ brandName, onLogin }: AppScreenContentProps) {
  return <LoginBranch brandName={brandName} onLogin={onLogin} />;
}

function RaffleSelectionScreenBranch({
  sessionFlags: { isLingering, isScanned },
  scannedUser,
  secondsLeft,
  onBackToHome,
  onClearScanData,
  onRaffleSelect,
}: AppScreenContentProps) {
  const scannedDni = scannedUser?.dni || "";
  return (
    <div
      key="raffle-selection"
      className="flex-1 h-full flex flex-col min-h-0 animate-page-show"
    >
      <RaffleSelectionScreen
        userName={getUserName(scannedUser)}
        userDni={scannedDni}
        onClearScanData={onClearScanData}
        hasScanData={isScanned}
        secondsLeft={secondsLeft}
        isLingering={isLingering}
        onSelect={onRaffleSelect}
        onBack={onBackToHome}
      />
    </div>
  );
}

function CheckinSelectionScreenBranch({
  sessionFlags: { isLingering, isScanned },
  scannedUser,
  secondsLeft,
  theme,
  onBackToHome,
  onCheckInSelect,
  onClearScanData,
  onEventRaffleSelect,
  onBackgroundCheckIn,
}: AppScreenContentProps) {
  const scannedDni = scannedUser?.dni || "";
  return (
    <div
      key="checkin-selection"
      className="flex-1 h-full flex flex-col min-h-0 animate-page-show"
    >
      <SelectionScreen
        userName={getUserName(scannedUser)}
        userDni={scannedDni}
        theme={theme}
        onClearScanData={onClearScanData}
        hasScanData={isScanned}
        secondsLeft={secondsLeft}
        isLingering={isLingering}
        onSelectCheckIn={onCheckInSelect}
        onSelectRaffle={onEventRaffleSelect}
        onBackgroundCheckIn={onBackgroundCheckIn}
        onBack={onBackToHome}
      />
    </div>
  );
}

function ConfirmationScreenBranch({
  sessionFlags: { isLingering, isScanned },
  scannedUser,
  secondsLeft,
  selectedRaffle,
  onBackToHome,
  onConfirmRegistration,
  onReportFlowError,
  onBeginProcessing,
  onClearScanData,
  onSetCurrentScreen,
  onClearQrAwaitingParticipantDni,
}: AppScreenContentProps) {
  return (
    <ConfirmationBranch
      selectedRaffle={selectedRaffle}
      scannedUser={scannedUser}
      onClearScanData={onClearScanData}
      secondsLeft={secondsLeft}
      isLingering={isLingering}
      isScanned={isScanned}
      onConfirmRegistration={onConfirmRegistration}
      onReportFlowError={onReportFlowError}
      onBeginProcessing={onBeginProcessing}
      onSetCurrentScreen={onSetCurrentScreen}
      onBackToHome={onBackToHome}
      onClearQrAwaitingParticipantDni={onClearQrAwaitingParticipantDni}
    />
  );
}

function SuccessEnrollmentScreenBranch({
  createdVoucher,
  secondaryVoucher,
  completionNotice,
  brandTicketLogoSrc,
  onBackToHome,
  onShowGoodbye,
}: AppScreenContentProps) {
  return (
    <div
      key="success-enrollment"
      className="flex-1 h-full flex flex-col min-h-0 animate-page-show"
    >
      <SuccessScreen
        key={`success-enrollment-${brandTicketLogoSrc}`}
        type="enrollment"
        voucher={createdVoucher}
        secondaryVoucher={secondaryVoucher}
        noticeMessage={completionNotice}
        logoSrc={brandTicketLogoSrc}
        onDone={onBackToHome}
        onShowGoodbye={onShowGoodbye}
      />
    </div>
  );
}

function SuccessCheckinScreenBranch({
  createdVoucher,
  secondaryVoucher,
  completionNotice,
  brandTicketLogoSrc,
  onBackToHome,
  onShowGoodbye,
}: AppScreenContentProps) {
  return (
    <div
      key="success-checkin"
      className="flex-1 h-full flex flex-col min-h-0 animate-page-show"
    >
      <SuccessScreen
        key={`success-checkin-${brandTicketLogoSrc}`}
        type="checkin"
        voucher={createdVoucher}
        secondaryVoucher={secondaryVoucher}
        noticeMessage={completionNotice}
        logoSrc={brandTicketLogoSrc}
        onDone={onBackToHome}
        onShowGoodbye={onShowGoodbye}
      />
    </div>
  );
}

function GoodbyeScreenBranch({
  createdVoucher,
  scannedUser,
  vipBalance,
  selectedRaffle,
  brandName,
  brandTicketLogoSrc,
  onClearScanData,
}: AppScreenContentProps) {
  return (
    <GoodbyeBranch
      scannedUser={scannedUser}
      selectedRaffle={selectedRaffle}
      createdVoucher={createdVoucher}
      vipBalance={vipBalance}
      brandTicketLogoSrc={brandTicketLogoSrc}
      brandName={brandName}
      onClearScanData={onClearScanData}
    />
  );
}

function VoucherInfoScreenBranch({
  voucherData,
  brandTicketLogoSrc,
  onBackToHome,
}: AppScreenContentProps) {
  if (!voucherData) return null;
  return (
    <div
      key="voucher-info"
      className="flex-1 h-full flex flex-col min-h-0 animate-page-show"
    >
      <VoucherInfoScreen
        voucher={voucherData}
        logoSrc={brandTicketLogoSrc}
        onDone={onBackToHome}
      />
    </div>
  );
}

const SCREEN_BRANCHES: Partial<
  Record<AppState, ComponentType<AppScreenContentProps>>
> = {
  HOME: HomeScreenBranch,
  VIP_CLUB: VipClubScreenBranch,
  FIDELITY_PROMO: FidelityPromoScreenBranch,
  CAMPAIGNS_V2: CampaignsV2ScreenBranch,
  CAMPAIGNS_AVAILABILITY: CampaignsAvailabilityScreenBranch,
  LOGIN: LoginScreenBranch,
  RAFFLE_SELECTION: RaffleSelectionScreenBranch,
  CHECKIN_SELECTION: CheckinSelectionScreenBranch,
  CONFIRMATION: ConfirmationScreenBranch,
  SUCCESS_ENROLLMENT: SuccessEnrollmentScreenBranch,
  SUCCESS_CHECKIN: SuccessCheckinScreenBranch,
  GOODBYE: GoodbyeScreenBranch,
  VOUCHER_INFO: VoucherInfoScreenBranch,
};

export function AppScreenContent(props: AppScreenContentProps) {
  const Branch = SCREEN_BRANCHES[props.currentScreen];
  return Branch ? <Branch {...props} /> : null;
}
