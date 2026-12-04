import React from "react";
import {
  FaAngleRight,
  FaArrowLeft,
  FaCalendarDays,
  FaCircleCheck,
  FaCircleExclamation,
  FaCircleNotch,
  FaClockRotateLeft,
  FaStar,
  FaTicket,
  FaUserLarge,
} from "react-icons/fa6";
import { CountdownTimer } from "../components/CountdownTimer";
import { StatusLoader } from "../components/StatusLoader";
import {
  formatDate,
  formatTime,
  useCampaignData,
  type Campaign,
  type Conversion,
} from "../hooks/useCampaignData";
import { useEventData, type CheckInEvent } from "../hooks/useEventData";
import { useTapCooldown } from "../hooks/useTapCooldown";
import {
  getParticipationBlockReason,
  getParticipationResetLabel,
  resolveEffectiveParticipationCampaign,
} from "../utils/participationCooldown";

interface CheckInSelectionScreenProps {
  onSelectCheckIn: (event: CheckInEvent) => void;
  onSelectRaffle: (raffle: Campaign) => void;
  onBackgroundCheckIn: (event: CheckInEvent) => void;
  onBack: () => void;
  onClearScanData: () => void;
  hasScanData: boolean;
  userName: string;
  userDni: string;
  theme: "dark" | "light";
  secondsLeft?: number;
  isLingering?: boolean;
}

type PendingAction =
  | { eventId: string; action: "checkin" | "raffle" }
  | null;

function toTitleCase(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("es-AR")
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toLocaleUpperCase("es-AR") + word.slice(1))
    .join(" ");
}

function normalizeText(value: string): string {
  return String(value || "")
    .toLocaleLowerCase("es-AR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function formatCampaignSchedule(startsAt?: string, endsAt?: string): string {
  if (!startsAt && !endsAt) return "";

  const isDateOnly = (value?: string) =>
    Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value.trim()));
  const parseDateValue = (value?: string) => {
    if (!value) return null;
    const normalized = value.trim();
    if (isDateOnly(normalized)) {
      const [year, month, day] = normalized.split("-").map(Number);
      return new Date(year, month - 1, day);
    }
    const parsed = new Date(normalized);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  };

  const start = parseDateValue(startsAt);
  const end = parseDateValue(endsAt);
  const dayMonth = (d: Date) => `${d.getDate()}/${d.getMonth() + 1}`;

  if (start && end) {
    if (dayMonth(start) === dayMonth(end)) {
      return dayMonth(start);
    }

    return `${dayMonth(start)} al ${dayMonth(end)}`;
  }

  const single = start ?? end;
  if (!single) return "";

  return dayMonth(single);
}

function getHistoryChip(conv: Conversion, theme: "dark" | "light") {
  const kind = String(conv.tipo_campana ?? "").toLowerCase();

  if (kind === "evento") {
    return {
      label: "Check-in",
      className:
        theme === "light"
          ? "border-sky-300/70 bg-sky-100/90 text-sky-800"
          : "border-sky-400/35 bg-sky-500/14 text-sky-100",
    };
  }

  return {
    label: "Participación",
    className:
      theme === "light"
        ? "border-emerald-300/70 bg-emerald-100/90 text-emerald-800"
        : "border-emerald-400/35 bg-emerald-500/14 text-emerald-100",
  };
}

interface CheckInHeaderProps {
  onBack: () => void;
  backTap: ReturnType<typeof useTapCooldown>;
  secondsLeft?: number;
  isLingering?: boolean;
  onClearScanData: () => void;
  hasScanData: boolean;
}

const CheckInHeader: React.FC<CheckInHeaderProps> = ({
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

interface CheckInUserProfileProps {
  greetingName: string;
}

const CheckInUserProfile: React.FC<CheckInUserProfileProps> = ({ greetingName }) => (
  <div className="flex flex-col items-center mb-8 xl:mb-0 xl:w-[350px] 2xl:w-[460px] shrink-0 xl:justify-center xl:-mt-[60px]">
    <div className="relative w-44 h-44 md:w-52 md:h-52 xl:w-64 xl:h-64 2xl:w-72 2xl:h-72 mb-6 xl:mb-10 raffle-profile-shell">
      <div className="raffle-profile-ring absolute inset-0 rounded-full"></div>
      <div className="raffle-profile-core absolute inset-2 xl:inset-3 rounded-full flex items-center justify-center">
        <FaUserLarge className="raffle-profile-icon text-brand-red text-8xl xl:text-9xl" />
      </div>

      <div className="raffle-profile-badge absolute bottom-2 right-2 xl:bottom-4 xl:right-4 w-14 h-14 xl:w-16 xl:h-16 flex items-center justify-center rounded-full z-10">
        <FaCircleCheck className="text-brand-red text-3xl xl:text-4xl" />
      </div>
    </div>
    <h1 className="raffle-greeting text-5xl md:text-6xl xl:text-7xl 2xl:text-[5.5rem] mb-2 xl:mb-4 text-center">
      Hola,{" "}
      <span className="raffle-greeting-name text-brand-red">
        {greetingName}
      </span>
    </h1>
    <p className="raffle-greeting-subtitle text-center xl:text-xl 2xl:text-2xl xl:leading-relaxed">
      Estas son tus promociones de hoy
    </p>
  </div>
);

function toCheckInEvent(campaign: Campaign): CheckInEvent {
  return {
    id: String(campaign.id),
    campaignId: Number(campaign.id),
    relatedCampaignId: null,
    conversionCampaignId: null,
    title: campaign.title,
    subtitle: campaign.subtitle,
    schedule: "",
    disabled: Boolean(campaign.disabled),
    prizeCount: Number(campaign.prizeCount ?? 0),
    participated: Boolean(campaign.participated),
  } as unknown as CheckInEvent;
}

interface CheckInParticipateActionProps {
  isBusy: boolean;
  isRafflePending: boolean;
  isSpecialEvent: boolean;
  detailTextClassName: string;
  onParticipate: () => void;
}

const CheckInParticipateAction: React.FC<CheckInParticipateActionProps> = ({
  isBusy,
  isRafflePending,
  isSpecialEvent,
  detailTextClassName,
  onParticipate,
}) => (
  <>
    <button
      type="button"
      onClick={onParticipate}
      disabled={isBusy}
      data-cooldown={isRafflePending ? "true" : undefined}
      data-special-event={isSpecialEvent ? "true" : undefined}
      className={`kiosk-pressable group relative w-full flex items-center justify-center gap-2 md:gap-3 xl:gap-4 px-5 md:px-7 xl:px-8 h-11 md:h-13 xl:h-16 2xl:h-20 rounded-full xl:rounded-[2rem] font-black uppercase tracking-widest xl:tracking-[0.16em] text-[11px] md:text-sm xl:text-xl 2xl:text-2xl border active:scale-95 transition-transform overflow-hidden ${
        isSpecialEvent
          ? "special-event-button"
          : "bg-gradient-to-tr from-brand-red to-brand-red-bright text-white border-white/10 shadow-[0_7px_18px_rgb(var(--brand-red-rgb)/0.32)]"
      }`}
    >
      <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,transparent_20%,rgba(255,255,255,0.3)_45%,transparent_70%)] animate-[special-shine_1.9s_linear_infinite]" />
      {isSpecialEvent && <FaStar className="relative z-10 text-xs md:text-base xl:text-2xl 2xl:text-3xl" />}
      <span className="raffle-available-cta-label relative z-10">
        Participar
      </span>
      {isRafflePending ? (
        <FaCircleNotch className="kiosk-radiant-spinner relative z-10 text-xs md:text-base xl:text-2xl 2xl:text-3xl raffle-available-cta-icon" />
      ) : null}
    </button>
    {isSpecialEvent && (
      <p className={`mt-2 text-center text-[0.62rem] md:text-[0.72rem] xl:text-[0.82rem] font-semibold ${detailTextClassName}`}>
        En curso ahora
      </p>
    )}
  </>
);

interface CheckInBlockedParticipationProps {
  participationBlockReason: string;
  isSpecialEvent: boolean;
  displaySchedule: string;
  participationResetLabel: string | null;
  reusable: boolean | undefined;
  theme: "dark" | "light";
}

const CheckInBlockedParticipation: React.FC<CheckInBlockedParticipationProps> = ({
  participationBlockReason,
  isSpecialEvent,
  displaySchedule,
  participationResetLabel,
  reusable,
  theme,
}) => (
  <div
    className={`w-full min-h-11 md:min-h-13 xl:min-h-20 2xl:min-h-24 rounded-2xl xl:rounded-3xl border px-3 md:px-4 xl:px-6 py-2 md:py-2.5 xl:py-4 text-center flex items-center justify-center ${
      theme === "light"
        ? "border-slate-300/80 bg-slate-200/50 text-slate-800"
        : "border-white/20 bg-white/10 text-white/85"
    }`}
  >
    <div className="w-full flex flex-col items-center gap-2">
      <div className="flex flex-col items-center gap-0.5 text-center text-[0.72rem] md:text-[0.78rem] xl:text-[1rem] 2xl:text-[1.125rem] font-semibold leading-tight">
        <span>
          {participationBlockReason === "no_stock"
            ? "Sin premios disponibles"
            : "Ya estás anotado"}
        </span>
        {participationBlockReason !== "no_stock" &&
          isSpecialEvent &&
          displaySchedule && <span>Te esperamos el {displaySchedule}</span>}
      </div>
      {reusable !== false &&
        participationBlockReason === "cooldown" &&
        participationResetLabel && (
          <p
            className={`w-full text-center text-[0.58rem] md:text-[0.64rem] xl:text-[0.78rem] 2xl:text-[0.88rem] font-semibold uppercase tracking-[0.06em] ${
              theme === "light" ? "text-slate-500" : "text-white/70"
            }`}
          >
            {participationResetLabel.toUpperCase()}
          </p>
        )}
    </div>
  </div>
);

interface CheckInCampaignCardProps {
  campaign: Campaign;
  linkedEvent?: CheckInEvent;
  displaySchedule: string;
  cardState: "available" | "blocked" | "inactive";
  raffleState: "idle" | "pending" | "cooldown";
  isSpecialEvent: boolean;
  participationBlockReason: string;
  participationResetLabel: string | null;
  detailTextClassName: string;
  theme: "dark" | "light";
  onSelectRaffle: (event: CheckInEvent, raffle: Campaign) => void;
}

const CheckInCampaignCard: React.FC<CheckInCampaignCardProps> = ({
  campaign,
  linkedEvent,
  displaySchedule,
  cardState,
  raffleState,
  isSpecialEvent,
  participationBlockReason,
  participationResetLabel,
  detailTextClassName,
  theme,
  onSelectRaffle,
}) => {
  const targetRaffle = campaign;
  const canParticipate = cardState === "available";
  const allActionsDisabled = cardState === "inactive";
  const isRafflePending = raffleState === "pending";
  const isBusy = raffleState !== "idle";

  const selectRaffle = () => {
    if (!targetRaffle) return;
    onSelectRaffle(linkedEvent ?? toCheckInEvent(campaign), targetRaffle);
  };

  return (
    <div
      role="button"
      aria-disabled={!canParticipate}
      tabIndex={canParticipate ? 0 : -1}
      onClick={() => {
        if (!canParticipate) return;
        selectRaffle();
      }}
      onKeyDown={(ev) => {
        if (!canParticipate) return;
        if ((ev.key === "Enter" || ev.key === " ") && targetRaffle) {
          ev.preventDefault();
          selectRaffle();
        }
      }}
      className={`kiosk-raffle-campaign-card kiosk-pressable--panel group ${
        allActionsDisabled
          ? "kiosk-raffle-campaign-card--disabled"
          : "kiosk-raffle-campaign-card--enabled"
      }`}
    >
      {!allActionsDisabled && (
        <div className="raffle-card-red-movement" aria-hidden="true">
          <div className="raffle-card-red-movement__glow" />
          <div className="raffle-card-red-movement__flow" />
        </div>
      )}
      <div className="raffle-available-content absolute inset-0 px-6 md:px-8 xl:px-10 py-4 md:py-4.5 xl:py-5 flex flex-row items-center justify-between gap-4 xl:gap-8 text-left">
        <div className="raffle-available-copy relative z-10 min-w-0 space-y-1 md:space-y-1.5 xl:space-y-2">
          <h3 className="raffle-available-title w-full text-[2rem] md:text-[2.2rem] xl:text-[2.75rem] 2xl:text-[3.2rem] leading-[1.02]">
            {campaign.title}
          </h3>
          <p className="raffle-available-subtitle w-full text-[1.28rem] md:text-[1.42rem] xl:text-[1.7rem] 2xl:text-[2rem] leading-[1.08]">
            {campaign.subtitle}
          </p>
          {displaySchedule ? (
            <div
              className={`flex flex-wrap items-center gap-2 text-[0.86rem] md:text-[0.94rem] xl:text-[1rem] 2xl:text-[1.08rem] font-bold uppercase tracking-[0.08em] ${detailTextClassName}`}
            >
              <span className="inline-flex items-center gap-2 xl:gap-3">
                <FaCalendarDays className="checkin-event-meta-icon xl:text-2xl" />
                {displaySchedule}
              </span>
            </div>
          ) : null}
        </div>

        <div className="relative z-10 shrink-0 w-[13rem] md:w-[14.5rem] xl:w-[17rem] 2xl:w-[20rem] self-start xl:self-center xl:mt-0">
          {canParticipate ? (
            <CheckInParticipateAction
              isBusy={isBusy}
              isRafflePending={isRafflePending}
              isSpecialEvent={isSpecialEvent}
              detailTextClassName={detailTextClassName}
              onParticipate={selectRaffle}
            />
          ) : (
            <CheckInBlockedParticipation
              participationBlockReason={participationBlockReason}
              isSpecialEvent={isSpecialEvent}
              displaySchedule={displaySchedule}
              participationResetLabel={participationResetLabel}
              reusable={campaign.reusable}
              theme={theme}
            />
          )}
        </div>

      </div>
    </div>
  );
};

interface CheckInHistorySectionProps {
  loadingConversions: boolean;
  conversions: Conversion[];
  historyOpen: boolean;
  onToggleHistory: () => void;
  theme: "dark" | "light";
}

const CheckInHistorySection: React.FC<CheckInHistorySectionProps> = ({
  loadingConversions,
  conversions,
  historyOpen,
  onToggleHistory,
  theme,
}) => (
  <div className="pt-6">
    <button
      type="button"
      onClick={onToggleHistory}
      className="kiosk-history-toggle-header flex items-center gap-4 mb-6 w-full"
    >
      <div className="kiosk-history-toggle-header__divider flex-1"></div>
      <div className="flex items-center gap-2 whitespace-nowrap">
        <h3 className="kiosk-history-toggle-header__title">Historial</h3>
        <span className={`kiosk-history-toggle-header__chevron inline-block text-lg transition-transform duration-300 ${historyOpen ? 'rotate-90' : ''}`}>
          <FaAngleRight />
        </span>
      </div>
      <div className="kiosk-history-toggle-header__divider flex-1"></div>
    </button>

    <div className={`kiosk-history-animated-wrapper ${historyOpen ? "open" : ""}`}>
      <div className="kiosk-history-animated-inner">
        <div
          className="kiosk-history-list kiosk-history-list--flat"
          aria-label="Listado solo informativo de movimientos"
        >
          {loadingConversions ? (
            <StatusLoader
              className="raffle-history-loader py-10"
              size="large"
              icon={<FaTicket className="status-loader__icon" />}
              title="Obteniendo historial"
              subtitle="Consultando movimientos previos"
              showProgress={false}
            />
          ) : conversions.length === 0 ? (
            <div className="kiosk-history-empty-state text-center">
              <p className="text-gray-500 font-bold uppercase tracking-widest text-xl">
                No se registraron movimientos anteriores
              </p>
            </div>
          ) : (
            conversions.map((conv) => {
              const chip = getHistoryChip(conv, theme);

              return (
                <div
                  key={conv.id_conversion}
                  className="kiosk-history-item kiosk-raffle-history-row--readonly"
                >
                  <div className="kiosk-history-item__main">
                    <div className="kiosk-history-item__marker" aria-hidden="true">
                      <FaClockRotateLeft />
                    </div>
                    <div className="kiosk-history-item__copy">
                      <h4 className="raffle-history-campaign mb-1.5">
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
                    <span className="kiosk-history-status">{chip.label}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  </div>
);

export const CheckInSelectionScreen: React.FC<CheckInSelectionScreenProps> = ({
  onSelectCheckIn: _onSelectCheckIn,
  onSelectRaffle,
  onBackgroundCheckIn: _onBackgroundCheckIn,
  onBack,
  onClearScanData,
  hasScanData,
  userName,
  userDni,
  theme,
  secondsLeft,
  isLingering,
}) => {
  const backTap = useTapCooldown();
  const raffleTap = useTapCooldown(1000);
  const [clockTick, setClockTick] = React.useState(() => Date.now());
  const [pendingAction, setPendingAction] = React.useState<PendingAction>(null);
  const actionDelayTimeoutRef = React.useRef<number | null>(null);
  const { events, loading, error } = useEventData(userDni);
  const {
    campaigns,
    conversions,
    loadingConversions,
    loading: loadingCampaigns,
  } = useCampaignData(userDni);
  const [historyOpen, setHistoryOpen] = React.useState(
    () => conversions?.some(
      (c) => Date.now() - new Date(c.fecha_conversion).getTime() < 7 * 24 * 60 * 60 * 1000,
    ) ?? false,
  );

  void _onSelectCheckIn;
  void _onBackgroundCheckIn;

  React.useEffect(() => {
    const timer = window.setInterval(() => setClockTick(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  React.useEffect(() => {
    return () => {
      if (actionDelayTimeoutRef.current !== null) {
        window.clearTimeout(actionDelayTimeoutRef.current);
      }
    };
  }, []);

  const detailTextClassName =
    theme === "light" ? "text-slate-600" : "text-white/70";
  const greetingName = toTitleCase(userName).split(/\s+/)[0] || "";

  const handleRaffleSelect = React.useCallback((
    event: CheckInEvent,
    raffle: Campaign,
  ) => {
    if (raffleTap.isCoolingDown) return;
    raffleTap.runWithCooldown(() => {
      setPendingAction({ eventId: event.id, action: "raffle" });
      actionDelayTimeoutRef.current = window.setTimeout(() => {
        const enrichedRaffle = {
          ...raffle,
          associatedCampaignId:
            Number(event.campaignId) > 0 &&
            Number(event.campaignId) !== Number(raffle.id)
              ? Number(event.campaignId)
              : null,
        } as Campaign & { associatedCampaignId?: number | null };
        onSelectRaffle(enrichedRaffle);
        setPendingAction(null);
        actionDelayTimeoutRef.current = null;
      }, 350);
    });
  }, [onSelectRaffle, raffleTap]);

  const sortedCampaigns = [...campaigns].sort((a, b) => {
    const aEvent = events.find((event) => {
      const ids = [
        event.relatedCampaignId,
        event.conversionCampaignId,
        event.campaignId,
      ].filter((value): value is number => Number(value) > 0);
      return (
        ids.includes(Number(a.id)) ||
        normalizeText(event.title) === normalizeText(a.title)
      );
    });
    const bEvent = events.find((event) => {
      const ids = [
        event.relatedCampaignId,
        event.conversionCampaignId,
        event.campaignId,
      ].filter((value): value is number => Number(value) > 0);
      return (
        ids.includes(Number(b.id)) ||
        normalizeText(event.title) === normalizeText(b.title)
      );
    });
    return Number(Boolean(bEvent)) - Number(Boolean(aEvent));
  });

  const specialEventStyleTag = (
    <style>{`
      .kiosk-container .kiosk-page .special-event-button[data-special-event="true"] {
        background: linear-gradient(90deg, #FFD56B 0%, #FFEE9E 48%, #E3B341 100%) !important;
        background-image: linear-gradient(90deg, #FFD56B 0%, #FFEE9E 48%, #E3B341 100%) !important;
        color: #2B1B00 !important;
        border-color: #F7E2A5 !important;
        box-shadow: 0 0 0 1px rgba(247,226,165,0.8), 0 0 16px rgba(255,214,107,0.65), 0 0 34px rgba(227,179,65,0.48) !important;
      }
      .kiosk-container .kiosk-page .special-event-button[data-special-event="true"] * {
        color: #2B1B00 !important;
      }
      @keyframes special-shine {
        0% { transform: translateX(-120%); opacity: 0; }
        35% { opacity: 0.75; }
        100% { transform: translateX(140%); opacity: 0; }
      }
    `}</style>
  );

  return (
    <div className="kiosk-page raffle-page">
      <CheckInHeader
        onBack={onBack}
        backTap={backTap}
        secondsLeft={secondsLeft}
        isLingering={isLingering}
        onClearScanData={onClearScanData}
        hasScanData={hasScanData}
      />

      <div className="flex-1 flex flex-col xl:flex-row min-h-0 xl:gap-16 2xl:gap-32">
        <CheckInUserProfile greetingName={greetingName} />

        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-10 xl:kiosk-bottom-safe pr-2">
          {loading || loadingCampaigns ? (
            <StatusLoader
              className="processing-status-loader py-24"
              icon={<FaTicket className="status-loader__icon text-4xl md:text-5xl" />}
              title="Buscando eventos"
              subtitle="Preparando check-in y participaciones"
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
                No hay eventos <br /> disponibles para hoy
              </p>
              <p className="text-gray-500 text-xl font-medium">
                Volvé pronto para nuevas activaciones.
              </p>
            </div>
          ) : (
            <div className="space-y-5 md:space-y-6">
              {sortedCampaigns.map((campaign) => {
                const linkedEvent = events.find((event) => {
                  const ids = [
                    event.relatedCampaignId,
                    event.conversionCampaignId,
                    event.campaignId,
                  ].filter((value): value is number => Number(value) > 0);
                  return (
                    ids.includes(Number(campaign.id)) ||
                    normalizeText(event.title) === normalizeText(campaign.title)
                  );
                });
                const relatedRaffle = campaign;
                const displaySchedule =
                  (linkedEvent && linkedEvent.schedule) ||
                  formatCampaignSchedule(campaign.startsAt, campaign.endsAt);
                const isRafflePending =
                  pendingAction?.eventId === String(campaign.id) &&
                  pendingAction.action === "raffle";
                const canCheckIn = Boolean(linkedEvent && !linkedEvent.disabled);
                const targetRaffle = relatedRaffle;
                const effectiveParticipationCampaign =
                  resolveEffectiveParticipationCampaign(campaign, linkedEvent);
                const participationBlockReason = getParticipationBlockReason(
                  effectiveParticipationCampaign,
                  conversions,
                  clockTick,
                );
                const participationBlocked = participationBlockReason !== "none";
                const participationResetLabel = getParticipationResetLabel(
                  conversions,
                  campaign.title,
                  clockTick,
                );
                const canParticipate = Boolean(
                  targetRaffle && !participationBlocked,
                );
                const isSpecialEvent = Boolean(
                  linkedEvent && canCheckIn && relatedRaffle && canParticipate,
                );
                const cardState = canParticipate
                  ? "available"
                  : canCheckIn
                    ? "blocked"
                    : "inactive";
                const raffleState = isRafflePending
                  ? "pending"
                  : raffleTap.isCoolingDown
                    ? "cooldown"
                    : "idle";

                return (
                  <CheckInCampaignCard
                    key={campaign.id}
                    campaign={campaign}
                    linkedEvent={linkedEvent}
                    displaySchedule={displaySchedule}
                    cardState={cardState}
                    raffleState={raffleState}
                    isSpecialEvent={isSpecialEvent}
                    participationBlockReason={participationBlockReason}
                    participationResetLabel={participationResetLabel}
                    detailTextClassName={detailTextClassName}
                    theme={theme}
                    onSelectRaffle={handleRaffleSelect}
                  />
                );
              })}
            </div>
          )}

          {(loadingConversions || conversions.length > 0) && (
            <CheckInHistorySection
              loadingConversions={loadingConversions}
              conversions={conversions}
              historyOpen={historyOpen}
              onToggleHistory={() => setHistoryOpen((v) => !v)}
              theme={theme}
            />
          )}
        </div>
      </div>
      {specialEventStyleTag}
    </div>
  );
};
