import { formatCampaignMessage } from "../utils/campaignMessage";
import { CampaignInscribeButton } from "../components/CampaignInscribeButton";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  FaArrowLeft,
  FaCircleCheck,
  FaCircleExclamation,
  FaTicket,
  FaUserLarge,
  FaAngleRight,
  FaClockRotateLeft,
} from "react-icons/fa6";
import { API_V1_URL } from "../config/api";
import { getAuthHeaders } from "../utils/authSession";
import { filterTotemConversions, formatDate, formatTime, type Conversion } from "../hooks/useCampaignData";
import { CountdownTimer } from "../components/CountdownTimer";
import { StatusLoader } from "../components/StatusLoader";
import { useTapCooldown } from "../hooks/useTapCooldown";
import {
  useCampaignAvailability,
  type CampaignAvailabilityItem,
  type CampaignAvailabilityResponse,
} from "../hooks/useCampaignAvailability";
import { filterCampanasForTotemList } from "../utils/campaignAvailabilityVisibility";

type CampaignsAvailabilityScreenProps = {
  userDni: string;
  userName: string;
  apiVersion?: "v1" | "v2";
  onBack: () => void;
  onSelect: (campana: CampaignAvailabilityItem) => void;
  onClearScanData: () => void;
  hasScanData: boolean;
  secondsLeft?: number;
  isLingering?: boolean;
};

function CampaignBlockedNotice({ razones }: { razones: string[] }) {
  const primary = razones[0] ?? "Esta promoción no está disponible para tu DNI";

  return (
    <div className="w-full min-h-11 md:min-h-13 xl:min-h-20 2xl:min-h-24 rounded-2xl xl:rounded-3xl border border-white/20 bg-white/10 px-3 md:px-4 xl:px-6 py-2 md:py-2.5 xl:py-4 text-center flex items-center justify-center">
      <div className="w-full flex flex-col items-center gap-2">
        <p className="text-[0.72rem] md:text-[0.78rem] xl:text-[1rem] 2xl:text-[1.125rem] font-semibold leading-tight text-white/85">
          {formatCampaignMessage(primary, "campaign")}
        </p>
        {razones.length > 1 &&
          razones.slice(1).map((razon) => (
            <p
              key={razon}
              className="w-full text-center text-[0.58rem] md:text-[0.64rem] xl:text-[0.78rem] 2xl:text-[0.88rem] font-semibold leading-snug text-white/70"
            >
              {formatCampaignMessage(razon, "campaign")}
            </p>
          ))}
      </div>
    </div>
  );
}

function CampaignCardAvailable({
  campana,
  onSelect,
  busy,
}: {
  campana: CampaignAvailabilityItem;
  onSelect: () => void;
  busy: boolean;
}) {
  return (
    <article className="kiosk-raffle-campaign-card kiosk-raffle-campaign-card--enabled relative w-full text-left">
      <div className="raffle-card-red-movement" aria-hidden="true">
        <div className="raffle-card-red-movement__glow" />
        <div className="raffle-card-red-movement__flow" />
      </div>
      {/* The card's enabled style disables child hit targets; this content owns the button interaction. */}
      <div style={{ pointerEvents: "auto" }} className="campaigns-availability-card-content relative z-10 px-6 md:px-8 xl:px-10 py-5 md:py-6 xl:py-7 flex items-center justify-between gap-6">
        <div className="min-w-0 space-y-2">
        <h3 className="raffle-available-title w-full xl:text-3xl 2xl:text-4xl leading-[1.12]">
          {campana.nombre_campana.trim()}
        </h3>
        {campana.detalle_campana?.trim() && (
          <p className="raffle-available-subtitle w-full xl:text-xl 2xl:text-2xl leading-snug">
            {campana.detalle_campana}
          </p>
        )}
        </div>
        <div className="relative z-10 shrink-0 w-[13rem] md:w-[14.5rem] xl:w-[17rem] 2xl:w-[20rem] self-start xl:self-center">
          <CampaignInscribeButton isPending={busy} isBusy={busy} onSelect={onSelect} ariaLabel={`Inscribirse en la promoción ${campana.nombre_campana.trim()}`} />
        </div>
      </div>
    </article>
  );
}

function CampaignCardBlocked({ campana }: { campana: CampaignAvailabilityItem }) {
  const razones = campana.validaciones.razones_bloqueo ?? [];

  return (
    <article className="kiosk-raffle-campaign-card kiosk-pressable--panel kiosk-campaign-availability-card--blocked relative w-full text-left">
      <div className="campaigns-availability-card-content relative z-10 px-6 md:px-8 xl:px-10 py-5 md:py-6 xl:py-7 flex items-center justify-between gap-6">
        <div className="min-w-0 space-y-2">
          <h3 className="raffle-available-title w-full xl:text-3xl 2xl:text-4xl leading-[1.12] opacity-80">
            {campana.nombre_campana.trim()}
          </h3>
          {campana.detalle_campana?.trim() && (
            <p className="raffle-available-subtitle w-full xl:text-xl 2xl:text-2xl leading-snug opacity-75">
              {campana.detalle_campana}
            </p>
          )}
        </div>
        <div className="relative z-10 shrink-0 w-[13rem] md:w-[14.5rem] xl:w-[17rem] 2xl:w-[20rem] self-start xl:self-center">
          <CampaignBlockedNotice razones={razones} />
        </div>
      </div>
    </article>
  );
}

function CampaignHistory({ userDni }: { userDni: string }) {
  const { data = [], isPending, error, refetch } = useQuery({
    queryKey: ["campaign-history", userDni],
    queryFn: async ({ signal }): Promise<Conversion[]> => {
      const response = await fetch(`${API_V1_URL}/conversion/${encodeURIComponent(userDni)}`, { signal, headers: { Accept: "application/json", ...getAuthHeaders() } });
      if (response.status === 404) return [];
      if (!response.ok) throw new Error("No pudimos cargar tu historial.");
      const payload = await response.json();
      if (!payload.ok) throw new Error("No pudimos cargar tu historial.");
      return filterTotemConversions(payload.conversions ?? []);
    },
    enabled: Boolean(userDni),
    retry: false,
  });

  return <div className="kiosk-history-list kiosk-history-list--flat" aria-label="Participaciones anteriores">
    {isPending ? <StatusLoader className="raffle-history-loader" compact icon={<FaTicket className="status-loader__icon" />} title="Obteniendo historial" subtitle="Consultando participaciones previas" showProgress={false} />
      : error ? <div className="kiosk-history-empty-state text-center"><p className="text-2xl">No pudimos cargar tu historial.</p><button type="button" onClick={() => void refetch()} className="kiosk-pressable mt-4 min-h-16 px-8 rounded-full bg-brand-red text-white text-2xl font-bold">Reintentar</button></div>
      : data.length === 0 ? <div className="kiosk-history-empty-state text-center"><p className="text-gray-500 text-2xl font-semibold">No tenés participaciones anteriores.</p></div>
      : data.map(conversion => <div key={conversion.id_conversion} className="kiosk-history-item kiosk-raffle-history-row--readonly">
        <div className="kiosk-history-item__main"><div className="kiosk-history-item__marker" aria-hidden="true"><FaClockRotateLeft /></div><div className="kiosk-history-item__copy"><h4 className="raffle-history-campaign">{conversion.nombre_campana}</h4><p className="raffle-history-prize">{conversion.descripcion_premio}</p></div></div>
        <div className="kiosk-history-item__meta"><span className="raffle-history-date block">{formatDate(conversion.fecha_conversion)}</span><span className="raffle-history-date block">{formatTime(conversion.fecha_conversion)}</span></div>
      </div>)}
  </div>;
}

export function CampaignsAvailabilityScreen(props: CampaignsAvailabilityScreenProps) {
  const availability = useCampaignAvailability(props.userDni, props.apiVersion);
  return <CampaignsAvailabilityView {...props} availability={availability} />;
}

export function CampaignsAvailabilityView({
  userDni,
  userName,
  onBack,
  onSelect,
  onClearScanData,
  hasScanData,
  secondsLeft,
  isLingering,
  availability: { data, loading, error },
  showHistory = true,
}: CampaignsAvailabilityScreenProps & {
  availability: { data: CampaignAvailabilityResponse | null; loading: boolean; error: string | null };
  showHistory?: boolean;
}) {
  const backTap = useTapCooldown(800);
  const selectTap = useTapCooldown(800);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyRequested, setHistoryRequested] = useState(false);

  const campanas =
    filterCampanasForTotemList(data?.campanas ?? []).slice().sort((a, b) => {
      const aOk = a.validaciones.disponible ? 1 : 0;
      const bOk = b.validaciones.disponible ? 1 : 0;
      return bOk - aOk;
    });
  const campanasInscribibles = campanas.filter((c) => c.validaciones.disponible)
    .length;
  const greetingName = userName.trim() || "Participante";

  return (
    <div className="kiosk-page raffle-page campaigns-availability-screen">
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
        <CountdownTimer
          secondsLeft={secondsLeft}
          isLingering={isLingering}
          onClearScanData={onClearScanData}
          hasScanData={hasScanData}
        />
      </div>

      <div className="flex-1 flex flex-col xl:flex-row min-h-0 xl:gap-12 2xl:gap-20">
        <div className="flex flex-col items-center mb-8 xl:mb-0 xl:w-[350px] 2xl:w-[460px] shrink-0 xl:justify-center xl:-mt-[160px]">
          <div className="relative w-44 h-44 md:w-52 md:h-52 xl:w-64 xl:h-64 2xl:w-72 2xl:h-72 mb-6 xl:mb-10 raffle-profile-shell">
            <div className="raffle-profile-ring absolute inset-0 rounded-full" />
            <div className="raffle-profile-core absolute inset-2 xl:inset-3 rounded-full flex items-center justify-center">
              <FaUserLarge className="raffle-profile-icon text-brand-red text-8xl xl:text-9xl" />
            </div>
            <div className="raffle-profile-badge absolute bottom-2 right-2 xl:bottom-4 xl:right-4 w-14 h-14 xl:w-16 xl:h-16 flex items-center justify-center rounded-full z-10">
              <FaCircleCheck className="text-brand-red text-3xl xl:text-4xl" />
            </div>
          </div>

          <h1 className="raffle-greeting text-4xl md:text-5xl xl:text-6xl 2xl:text-[5rem] mb-2 xl:mb-4 text-center leading-tight">
            Hola,{" "}
            <span className="raffle-greeting-name text-brand-red block xl:inline">
              {greetingName}
            </span>
          </h1>
          <p className="raffle-greeting-subtitle text-center xl:text-xl 2xl:text-2xl xl:leading-relaxed max-w-md">
            {data
              ? `${campanasInscribibles} disponibles`
              : "Estas son tus promociones"}
          </p>
        </div>

        <div className="campaigns-availability-scroll flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-6 xl:space-y-8 xl:kiosk-bottom-safe">
          {loading ? (
            <StatusLoader
              className="processing-status-loader py-24"
              icon={<FaTicket className="status-loader__icon text-4xl md:text-5xl" />}
              title="Consultando promociones"
              subtitle="Validando reglas y disponibilidad"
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
          ) : data ? (
            <>
              {campanas.length === 0 ? (
                <div className="kiosk-raffle-empty-state">
                  <FaCircleExclamation className="text-7xl text-brand-red mb-6" />
                  <p className="text-white text-3xl font-black mb-2 uppercase text-center px-10">
                    No hay promociones disponibles
                  </p>
                  <p className="text-gray-500 text-xl font-medium">
                    Volvé pronto para nuevas oportunidades.
                  </p>
                </div>
              ) : (
                <div className="space-y-5 md:space-y-6">
                  {campanas.map((campana) =>
                    campana.validaciones.disponible ? (
                      <CampaignCardAvailable
                        key={campana.id_campana}
                        campana={campana}
                        busy={selectTap.isCoolingDown}
                        onSelect={() =>
                          selectTap.runWithCooldown(() => onSelect(campana))
                        }
                      />
                    ) : (
                      <CampaignCardBlocked
                        key={campana.id_campana}
                        campana={campana}
                      />
                    ),
                  )}
                </div>
              )}
            </>
          ) : null}
          {showHistory && <section className="pt-6">
            <button type="button" aria-expanded={historyOpen} aria-controls="campaign-history" onClick={() => { setHistoryRequested(true); setHistoryOpen(open => !open); }} className="kiosk-history-toggle-header flex items-center gap-4 mb-6 w-full min-h-16">
              <span className="kiosk-history-toggle-header__divider flex-1" />
              <span className="kiosk-history-toggle-header__title">Historial</span>
              <FaAngleRight aria-hidden="true" className={`kiosk-history-toggle-header__chevron text-2xl transition-transform ${historyOpen ? "rotate-90" : ""}`} />
              <span className="kiosk-history-toggle-header__divider flex-1" />
            </button>
            <div id="campaign-history" className={`kiosk-history-animated-wrapper ${historyOpen ? "open" : ""}`} aria-hidden={!historyOpen} inert={!historyOpen}>
              <div className="kiosk-history-animated-inner">{historyRequested && <CampaignHistory key={userDni} userDni={userDni} />}</div>
            </div>
          </section>}
        </div>
      </div>
    </div>
  );
}
