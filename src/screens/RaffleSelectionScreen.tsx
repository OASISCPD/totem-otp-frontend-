import { CampaignInscribeButton } from "../components/CampaignInscribeButton";
import React, { useEffect, useRef, useState } from "react";
import {
  FaArrowLeft,
  FaCircleNotch,
  FaUserLarge,
  FaCircleCheck,
  FaClockRotateLeft,
  FaCircleExclamation,
  FaTicket,
} from "react-icons/fa6";
import { StatusLoader } from "../components/StatusLoader";
import { CountdownTimer } from "../components/CountdownTimer";
import { useTapCooldown } from "../hooks/useTapCooldown";
import {
  useCampaignData,
  formatDate,
  formatTime,
  type Campaign,
  type Conversion,
} from "../hooks/useCampaignData";
import {
  getParticipationResetLabel,
  isCampaignParticipationBlocked,
} from "../utils/participationCooldown";

const toTitleCase = (value: string) =>
  value
    .trim()
    .toLocaleLowerCase("es-AR")
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toLocaleUpperCase("es-AR") + word.slice(1))
    .join(" ");

interface RaffleSelectionScreenProps {
  onSelect: (raffle: Campaign) => void;
  onBack: () => void;
  onClearScanData: () => void;
  hasScanData: boolean;
  userName: string;
  userDni: string;
  secondsLeft?: number;
  isLingering?: boolean;
}

interface RaffleHeaderProps {
  onBack: () => void;
  backTap: ReturnType<typeof useTapCooldown>;
  secondsLeft?: number;
  isLingering?: boolean;
  onClearScanData: () => void;
  hasScanData: boolean;
}

const RaffleHeader: React.FC<RaffleHeaderProps> = ({
  onBack,
  backTap,
  secondsLeft,
  isLingering,
  onClearScanData,
  hasScanData,
}) => (
  <div className="raffle-header flex items-center justify-between mb-12 shrink-0 h-[120px]">
    <button
      type="button"
      onClick={() => backTap.runWithCooldown(onBack)}
      data-cooldown={backTap.isCoolingDown ? "true" : undefined}
      aria-label="Volver"
      className="confirmation-back-btn kiosk-back-btn"
    >
      <FaArrowLeft className="text-5xl text-white" />
    </button>

    <div className="flex justify-end">
      <CountdownTimer
        secondsLeft={secondsLeft}
        isLingering={isLingering}
        onClearScanData={onClearScanData}
        hasScanData={hasScanData}
      />
    </div>
  </div>
);

interface RaffleUserProfileProps {
  greetingName: string;
}

const RaffleUserProfile: React.FC<RaffleUserProfileProps> = ({ greetingName }) => (
  <div className="flex flex-col items-center mb-8 xl:mb-0 xl:w-[350px] 2xl:w-[460px] shrink-0 xl:justify-center xl:-mt-[160px]">
    <div className="relative w-44 h-44 md:w-52 md:h-52 xl:w-64 xl:h-64 2xl:w-72 2xl:h-72 mb-6 xl:mb-10 raffle-profile-shell">
      <div className="raffle-profile-ring absolute inset-0 rounded-full"></div>
      <div className="raffle-profile-core absolute inset-2 xl:inset-3 rounded-full flex items-center justify-center">
        <FaUserLarge className="raffle-profile-icon text-brand-red text-8xl xl:text-9xl" />
      </div>

      <div className="raffle-profile-badge absolute bottom-2 right-2 xl:bottom-4 xl:right-4 w-14 h-14 xl:w-16 xl:h-16 flex items-center justify-center rounded-full z-10 animate-in zoom-in-50 duration-500 delay-300 fill-mode-both transition-transform">
        <FaCircleCheck className="text-brand-red text-3xl xl:text-4xl" />
      </div>
    </div>
    <h1 className="raffle-greeting text-5xl md:text-6xl xl:text-7xl 2xl:text-[5.5rem] mb-2 xl:mb-4 text-center leading-tight">
      Hola,{" "}
      <span className="raffle-greeting-name text-brand-red block xl:inline">
        {greetingName}
      </span>
    </h1>
    <p className="raffle-greeting-subtitle text-center xl:text-xl 2xl:text-2xl xl:leading-relaxed">
      Tocá el sorteo al que quieras inscribirte
    </p>
  </div>
);

const isRaffleCardDisabled = (
  participationBlocked: boolean,
  isBusy: boolean,
  isVerifyingParticipation: boolean,
) => participationBlocked || isBusy || isVerifyingParticipation;

const buildRaffleCardClassName = (
  participationBlocked: boolean,
  isVerifyingParticipation: boolean,
) =>
  `kiosk-raffle-campaign-card kiosk-pressable--panel group ${
    participationBlocked || isVerifyingParticipation
      ? "kiosk-raffle-campaign-card--disabled"
      : "kiosk-raffle-campaign-card--enabled kiosk-clickable"
  }`;

interface RaffleCardBlockedNoticeProps {
  blockedByParticipation: boolean;
  participationResetLabel: string | null;
}

const RaffleCardBlockedNotice: React.FC<RaffleCardBlockedNoticeProps> = ({
  blockedByParticipation,
  participationResetLabel,
}) => (
  <div className="w-full min-h-11 md:min-h-13 xl:min-h-20 2xl:min-h-24 rounded-2xl xl:rounded-3xl border border-white/20 bg-white/10 px-3 md:px-4 xl:px-6 py-2 md:py-2.5 xl:py-4 text-center flex items-center justify-center">
    <div
      className={`w-full ${
        blockedByParticipation
          ? "flex flex-col items-center gap-2"
          : "flex items-center justify-center"
      }`}
    >
      <p className="text-[0.72rem] md:text-[0.78rem] xl:text-[1rem] 2xl:text-[1.125rem] font-semibold leading-tight text-white/85">
        {blockedByParticipation
          ? "Ya registramos tu participaci\u00f3n."
          : "Esta promoci\u00f3n se qued\u00f3 sin premios disponibles."}
      </p>
      {blockedByParticipation && participationResetLabel && (
        <p className="w-full text-center text-[0.58rem] md:text-[0.64rem] xl:text-[0.78rem] 2xl:text-[0.88rem] font-semibold uppercase tracking-[0.06em] text-white/70">
          {participationResetLabel}
        </p>
      )}
    </div>
  </div>
);

interface RaffleCampaignCardProps {
  raffle: Campaign;
  isPending: boolean;
  isBusy: boolean;
  isVerifyingParticipation: boolean;
  blockedByParticipation: boolean;
  participationResetLabel: string | null;
  onSelect: (raffle: Campaign) => void;
}

const RaffleCampaignCard: React.FC<RaffleCampaignCardProps> = ({
  raffle,
  isPending,
  isBusy,
  isVerifyingParticipation,
  blockedByParticipation,
  participationResetLabel,
  onSelect,
}) => {
  const participationBlocked = blockedByParticipation || !((raffle.prizeCount ?? 0) > 0);
  const cardDisabled = isRaffleCardDisabled(
    participationBlocked,
    isBusy,
    isVerifyingParticipation,
  );

  return (
    <div
      role="button"
      aria-disabled={cardDisabled}
      tabIndex={cardDisabled ? -1 : 0}
      onClick={() => onSelect(raffle)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect(raffle);
        }
      }}
      className={buildRaffleCardClassName(participationBlocked, isVerifyingParticipation)}
    >
      {!participationBlocked && !isVerifyingParticipation && (
        <div className="raffle-card-red-movement" aria-hidden="true">
          <div className="raffle-card-red-movement__glow" />
          <div className="raffle-card-red-movement__flow" />
        </div>
      )}
      <div className="raffle-available-content absolute inset-0 px-6 md:px-8 xl:px-10 py-5 md:py-6 xl:py-8 flex flex-row items-center justify-between gap-4 xl:gap-8 text-left">
        <div className="raffle-available-copy relative z-10 min-w-0 space-y-1.5 md:space-y-2 xl:space-y-3">
          <h3 className="raffle-available-title w-full xl:text-4xl 2xl:text-5xl leading-[1.1]">{raffle.title}</h3>
          <p className="raffle-available-subtitle w-full xl:text-2xl 2xl:text-3xl leading-snug">{raffle.subtitle}</p>
        </div>
        <div className="relative z-10 shrink-0 w-[13rem] md:w-[14.5rem] xl:w-[17rem] 2xl:w-[20rem] self-start xl:self-center xl:mt-0">
          {isVerifyingParticipation ? (
            <div className="w-full min-h-11 md:min-h-13 xl:min-h-20 2xl:min-h-24 rounded-full xl:rounded-[2rem] border border-white/15 bg-white/8 px-5 md:px-7 xl:px-8 py-2 md:py-2.5 xl:py-4 flex items-center justify-center gap-2 md:gap-3 text-white/75">
              <FaCircleNotch className="kiosk-radiant-spinner text-xs md:text-base xl:text-2xl 2xl:text-3xl shrink-0" />
              <span className="raffle-available-cta-label text-[11px] md:text-sm xl:text-xl 2xl:text-2xl font-black uppercase tracking-widest xl:tracking-[0.16em]">
                Verificando...
              </span>
            </div>
          ) : participationBlocked ? (
            <RaffleCardBlockedNotice
              blockedByParticipation={blockedByParticipation}
              participationResetLabel={participationResetLabel}
            />
          ) : (
            <CampaignInscribeButton
              isPending={isPending}
              isBusy={isBusy}
              onSelect={() => onSelect(raffle)}
            />
          )}
        </div>
      </div>
    </div>
  );
};

interface PastEventsSectionProps {
  loadingConversions: boolean;
  conversions: Conversion[];
}

const PastEventsSection: React.FC<PastEventsSectionProps> = ({
  loadingConversions,
  conversions,
}) => (
  <div className="pt-6">
    <div className="flex items-center gap-4 mb-6 ml-4">
      <div className="h-px flex-1 bg-white/10"></div>
      <div className="flex items-center gap-3 whitespace-nowrap">
        <h3 className="raffle-movements-title">
          Participaciones anteriores
        </h3>
      </div>
      <div className="h-px flex-1 bg-white/10"></div>
    </div>

    <div className="kiosk-history-list kiosk-history-list--flat" aria-label="Listado solo informativo de movimientos">
      {loadingConversions ? (
        <StatusLoader
          className="raffle-history-loader py-10"
          size="large"
          icon={<FaTicket className="status-loader__icon" />}
          title="Obteniendo historial"
          subtitle="Consultando participaciones previas"
          showProgress={false}
        />
      ) : conversions.length === 0 ? (
        <div className="kiosk-history-empty-state text-center">
          <p className="text-gray-500 font-bold uppercase tracking-widest text-xl">
            No se registraron sorteos anteriores
          </p>
        </div>
      ) : (
        conversions.map((conv) => (
          <div key={conv.id_conversion} className="kiosk-history-item kiosk-raffle-history-row--readonly">
            <div className="kiosk-history-item__main">
              <div className="kiosk-history-item__marker" aria-hidden="true">
                <FaClockRotateLeft />
              </div>
              <div className="kiosk-history-item__copy">
                <h4 className="raffle-history-campaign">
                  {conv.nombre_campana}
                </h4>
                <p className="raffle-history-prize">
                  {conv.descripcion_premio}
                </p>
              </div>
            </div>
            <div className="kiosk-history-item__meta">
              <span className="raffle-history-date block">
                {formatDate(conv.fecha_conversion)}
              </span>
              <span className="raffle-history-date block opacity-75">
                {formatTime(conv.fecha_conversion)}
              </span>
              <span className="kiosk-history-status">
                Entregado
              </span>
            </div>
          </div>
        ))
      )}
    </div>
  </div>
);

export const RaffleSelectionScreen: React.FC<RaffleSelectionScreenProps> = ({
  onSelect,
  onBack,
  onClearScanData,
  hasScanData,
  userName,
  userDni,
  secondsLeft,
  isLingering,
}) => {
  const { campaigns: rawCampaigns, conversions, loading, loadingConversions, error } = useCampaignData(userDni);
  const backTap = useTapCooldown();
  const selectTap = useTapCooldown();
  const [pendingRaffleId, setPendingRaffleId] = useState<string | null>(null);
  const [clockTick, setClockTick] = useState(() => Date.now());
  const selectDelayTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (selectDelayTimeoutRef.current !== null) {
        window.clearTimeout(selectDelayTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setClockTick(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const campaigns = (rawCampaigns || []).map((c) => ({
    ...c,
    title: toTitleCase(c.title),
    subtitle: c.subtitle ? toTitleCase(c.subtitle) : "",
  }));
  const greetingName = toTitleCase(userName).split(/\s+/)[0] || "";

  const handleRaffleSelect = (raffle: Campaign) => {
    if (isCampaignParticipationBlocked(raffle, conversions, clockTick)) return;

    selectTap.runWithCooldown(() => {
      setPendingRaffleId(raffle.id);
      selectDelayTimeoutRef.current = window.setTimeout(() => {
        onSelect(raffle);
        setPendingRaffleId(null);
        selectDelayTimeoutRef.current = null;
      }, 1000);
    });
  };

  return (
    <div className="kiosk-page raffle-page">
      <RaffleHeader
        onBack={onBack}
        backTap={backTap}
        secondsLeft={secondsLeft}
        isLingering={isLingering}
        onClearScanData={onClearScanData}
        hasScanData={hasScanData}
      />

      {/* Main Layout Area */}
      <div className="flex-1 flex flex-col xl:flex-row min-h-0 xl:gap-12 2xl:gap-20">
        <RaffleUserProfile greetingName={greetingName} />

        {/* Content Area - Scrollable Container */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-10 xl:kiosk-bottom-safe pr-2">
          {loading ? (
            <StatusLoader
              className="processing-status-loader py-24"
              icon={<FaTicket className="status-loader__icon text-4xl md:text-5xl" />}
              title="Buscando promociones"
              subtitle="Consultando promociones activas"
              showProgress={false}
            />
          ) : error ? (
            <div className="kiosk-raffle-empty-state">
              <FaCircleExclamation className="text-7xl text-brand-red mb-6" />
              <p className="text-white text-3xl font-black mb-2 uppercase text-center">
                {error}
              </p>
              <p className="text-gray-500 text-xl font-medium">
                Por favor, intentá nuevamente más tarde.
              </p>
            </div>
          ) : campaigns.length === 0 ? (
            <div className="kiosk-raffle-empty-state">
              <FaCircleExclamation className="text-7xl text-brand-red mb-6" />
              <p className="text-white text-3xl font-black mb-2 uppercase text-center px-10">
                No hay sorteos <br /> disponibles para hoy
              </p>
              <p className="text-gray-500 text-xl font-medium">
                Volvé pronto para nuevas oportunidades.
              </p>
            </div>
          ) : (
            <div className="space-y-5 md:space-y-6">
              {campaigns.map((raffle) => {
                const isPending = pendingRaffleId === raffle.id;
                const isBusy = selectTap.isCoolingDown;
                const participationBlocked = isCampaignParticipationBlocked(
                  raffle,
                  conversions,
                  clockTick,
                );
                const participationResetLabel = getParticipationResetLabel(
                  conversions,
                  raffle.title,
                  clockTick,
                );
                const blockedByParticipation =
                  participationBlocked &&
                  (raffle.prizeCount ?? 0) > 0;
                const isVerifyingParticipation = loadingConversions;

                return (
                  <RaffleCampaignCard
                    key={raffle.id}
                    raffle={raffle}
                    isPending={isPending}
                    isBusy={isBusy}
                    isVerifyingParticipation={isVerifyingParticipation}
                    blockedByParticipation={blockedByParticipation}
                    participationResetLabel={participationResetLabel}
                    onSelect={handleRaffleSelect}
                  />
                );
              })}
            </div>
          )}

          {(loadingConversions || conversions.length > 0) && (
            <PastEventsSection
              loadingConversions={loadingConversions}
              conversions={conversions}
            />
          )}
        </div>
      </div>
    </div>
  );
};
