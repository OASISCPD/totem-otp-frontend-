import { scheduleTimeout } from "../utils/scheduleTimeout";
import React from "react";
import { getEffectiveTotemId } from "../utils/totemSession";
import { getBaseDomainTotemConfig } from "../utils/domainInfo";
import {
  FaArrowLeft,
  FaCircleCheck,
  FaCircleNotch,
  FaDollarSign,
  FaFlag,
  FaIdCard,
  FaLocationDot,
  FaStar,
  FaQrcode,
} from "react-icons/fa6";
import { CountdownTimer } from "../components/CountdownTimer";
import { StatusLoader } from "../components/StatusLoader";
import { API_V1_URL } from "../config/api";
import type { VipBalanceData } from "../hooks/useClientApi";
import { isVipBalanceApiEnabledForSite } from "../utils/vipAvailability";
import { useTapCooldown } from "../hooks/useTapCooldown";
import type { AppTheme } from "../hooks/useAppTheme";
import { getAuthHeaders } from "../utils/authSession";
import { getKioskSessionId } from "../utils/kioskSession";

interface VipClubScreenProps {
  userName: string;
  userDni: string;
  totemId: number;
  onBack: () => void;
  onOpenPromotions: () => void;
  onClearScanData: () => void;
  hasScanData: boolean;
  secondsLeft?: number;
  isLingering?: boolean;
  theme: AppTheme;
  vipBalance?: VipBalanceData | null;
  onUpdateVipBalance?: (updated: VipBalanceData) => void;
  qrEnabledVip: boolean;
}

type VipTier = {
  name: string;
  min: number;
  max: number;
  color: string;
};

type VipBalancePeriod = {
  tipo_cuenta?: string;
  puntos_acumulados?: string | number | null;
  puntos_utilizados?: string | number | null;
  puntos_expirados?: string | number | null;
  puntos_disponibles?: string | number | null;
  inicio_periodo?: string | null;
  fin_periodo?: string | null;
};

type VipResumenPuntos = {
  puntos_acumulados?: string | number | null;
  puntos_utilizados?: string | number | null;
  puntos_expirados?: string | number | null;
  puntos_disponibles?: string | number | null;
};

type VipSocioBalance = {
  periodos?: VipBalancePeriod[];
  resumen?: {
    puntos?: VipResumenPuntos;
  };
};

type VipBalanceResponse = {
  code?: string;
  numero_socio?: number;
  dni?: string;
  categoria?: string;
  cliente_accion_diaria?: number;
  balance_data?: {
    getBalanceDeCuenta?: {
      sociosDatos?: Record<string, VipSocioBalance>;
    };
  };
};

type VipBalanceSummary = {
  pointsAvailable: number;
  pointsAccumulated: number;
  pointsUsed: number;
  pointsExpired: number;
  periods: VipBalancePeriod[];
};

const VIP_CATEGORIES: VipTier[] = [
  { name: "CLASIC", min: 0, max: 24999, color: "#FE0000" },
  { name: "GOLD", min: 25000, max: 74999, color: "#A98F44" },
  { name: "PLATINO", min: 75000, max: 149999, color: "#808080" },
  { name: "BLACK", min: 150000, max: 799999, color: "#000000" },
  { name: "DIAMOND", min: 800000, max: 14999999, color: "#0ABAB5" },
];

const DAILY_POINTS_CREDIT_AMOUNT = 150;
const DAILY_POINTS_CREDIT_REASON = "TOTEM PUNTOS POR VISITA CLASIC 150";
const DAILY_VISIT_ELIGIBLE_CATEGORIES = new Set(["CLASIC", "EMPLEADO"]);
const VIP_STATUS_MIN_LOADING_MS = 800;
const DAILY_CREDIT_MIN_LOADING_MS = 700;

type CreditingPayload = {
  totem_id: number;
  sesion_id: string;
  socio_id: number;
  puntos_carga: number;
  motivo: string;
  dni: string;
  nombre_cliente: string;
  puntos_antes: number;
};

type CreditingResponse = {
  ok?: boolean;
  message?: string;
  error_code?: string;
};

const VIP_SIGNUP_QR_IMAGE_SRC = "/assets/images/qrcode.png";


function toNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function getReadableTierColor(color: string, theme: AppTheme): string {
  if (theme === "light") return color;
  switch (color.toUpperCase()) {
    case "#000000":
      return "#E5E7EB";
    case "#0ABAB5":
      return "#86FFFF";
    case "#808080":
      return "#D1D5DB";
    case "#A98F44":
      return "#FDE68A";
    case "#FE0000":
      return "#F87171";
    default:
      return color;
  }
}

function resolveTierByCategory(category?: string | null): VipTier | null {
  const normalized = normalizeMemberCategory(category);
  if (!normalized) return null;
  return VIP_CATEGORIES.find((tier) => tier.name === normalized) ?? null;
}

function summaryFromResumen(resumen?: VipResumenPuntos): VipBalanceSummary | null {
  if (!resumen) return null;
  return {
    pointsAvailable: toNumber(resumen.puntos_disponibles),
    pointsAccumulated: toNumber(resumen.puntos_acumulados),
    pointsUsed: toNumber(resumen.puntos_utilizados),
    pointsExpired: toNumber(resumen.puntos_expirados),
    periods: [],
  };
}

function summaryFromPuntosPeriod(period?: VipBalancePeriod): VipBalanceSummary | null {
  if (!period) return null;
  return {
    pointsAvailable: toNumber(period.puntos_disponibles),
    pointsAccumulated: toNumber(period.puntos_acumulados),
    pointsUsed: toNumber(period.puntos_utilizados),
    pointsExpired: toNumber(period.puntos_expirados),
    periods: [period],
  };
}

function buildEmptySummary(): VipBalanceSummary {
  return {
    pointsAvailable: 0,
    pointsAccumulated: 0,
    pointsUsed: 0,
    pointsExpired: 0,
    periods: [],
  };
}

function normalizeMemberCategory(value?: string | null): string {
  const normalized = String(value || "")
    .trim()
    .toLocaleUpperCase("es-AR");
  if (normalized === "CLASIC" || normalized === "CLASSIC") return "CLASIC";
  return normalized;
}

function isEligibleForDailyVisit(category?: string | null): boolean {
  return DAILY_VISIT_ELIGIBLE_CATEGORIES.has(normalizeMemberCategory(category));
}

function buildBalanceSummary(
  balanceData: VipBalanceResponse["balance_data"],
): VipBalanceSummary {
  const sociosDatos = balanceData?.getBalanceDeCuenta?.sociosDatos;
  if (!sociosDatos) {
    return buildEmptySummary();
  }

  const socioEntries = Object.values(sociosDatos);

  for (const socio of socioEntries) {
    const fromResumen = summaryFromResumen(socio?.resumen?.puntos);
    if (fromResumen) {
      return fromResumen;
    }
  }

  const puntosPeriods: VipBalancePeriod[] = [];
  for (const socio of socioEntries) {
    const periods = Array.isArray(socio?.periodos) ? socio.periodos : [];
    for (const period of periods) {
      if (
        String(period.tipo_cuenta || "").trim().toLocaleLowerCase("es-AR") ===
        "puntos"
      ) {
        puntosPeriods.push(period);
      }
    }
  }

  const fromPuntosPeriod = summaryFromPuntosPeriod(puntosPeriods[0]);
  if (fromPuntosPeriod) {
    return fromPuntosPeriod;
  }

  const firstPeriod = socioEntries.flatMap((socio) =>
    Array.isArray(socio?.periodos) ? socio.periodos : [],
  )[0];

  return summaryFromPuntosPeriod(firstPeriod) ?? buildEmptySummary();
}

type VipBalanceState = {
  isNotVipMember: boolean;
  isVipStatusResolved: boolean;
  memberCategory: string;
  clienteAccionDiaria: number | null;
  balanceSummary: VipBalanceSummary;
};

const EMPTY_VIP_BALANCE_STATE: VipBalanceState = {
  isNotVipMember: false,
  isVipStatusResolved: false,
  memberCategory: "",
  clienteAccionDiaria: null,
  balanceSummary: buildEmptySummary(),
};

type VipBalanceAction =
  | {
      type: "APPLY_BALANCE";
      payload: {
        isNotVipMember: boolean;
        memberCategory: string;
        clienteAccionDiaria: number | null;
        balanceSummary: VipBalanceSummary;
      };
    }
  | { type: "MARK_RESOLVED" }
  | { type: "RESET" };

function vipBalanceReducer(
  state: VipBalanceState,
  action: VipBalanceAction,
): VipBalanceState {
  switch (action.type) {
    case "APPLY_BALANCE":
      return {
        ...action.payload,
        isVipStatusResolved: true,
      };
    case "MARK_RESOLVED":
      return {
        ...state,
        isVipStatusResolved: true,
      };
    case "RESET":
      return EMPTY_VIP_BALANCE_STATE;
  }
}

interface VipClubHeaderProps {
  onBack: () => void;
  backTap: ReturnType<typeof useTapCooldown>;
  secondsLeft?: number;
  isLingering?: boolean;
  onClearScanData: () => void;
  hasScanData: boolean;
}

const VipClubHeader: React.FC<VipClubHeaderProps> = ({
  onBack,
  backTap,
  secondsLeft,
  isLingering,
  onClearScanData,
  hasScanData,
}) => (
  <div className="flex h-[120px] shrink-0 items-center justify-between mb-8">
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
      maxSeconds={25}
    />
  </div>
);

interface VipClubSidebarProps {
  firstNameOnly: string;
  onOpenPromotions: () => void;
  theme: AppTheme;
}

const VipClubSidebar: React.FC<VipClubSidebarProps> = ({
  firstNameOnly,
  onOpenPromotions,
  theme,
}) => (
  <div className="mb-8 flex shrink-0 flex-col items-center xl:mb-0 xl:w-[320px] 2xl:w-[400px] xl:justify-center xl:-mt-[60px]">
      <div className="vip-avatar relative mb-6 h-44 w-44 md:h-52 md:w-52 xl:mb-8 xl:h-56 xl:w-56 2xl:h-64 2xl:w-64 rounded-full flex items-center justify-center">
        <img
          src="/assets/images/cvip.png"
          alt="Club VIP"
          className="h-28 w-28 object-contain xl:h-32 xl:w-32 2xl:h-36 2xl:w-36"
        />
      </div>

    <h1 className="raffle-greeting mb-3 text-center text-4xl leading-tight md:text-5xl xl:mb-4 xl:text-6xl 2xl:text-[4.5rem]">
      Hola,{" "}
      <span className="raffle-greeting-name text-brand-red">
        {firstNameOnly}
      </span>
    </h1>
    <p className="raffle-greeting-subtitle max-w-[28rem] text-center xl:text-lg 2xl:text-xl xl:leading-relaxed">
      Tus beneficios de hoy
    </p>
    <button
      type="button"
      onClick={onOpenPromotions}
      className={`kiosk-pressable mt-5 inline-flex items-center justify-center rounded-full border-2 bg-transparent px-6 py-3 text-sm font-bold tracking-[0.08em] transition-colors xl:text-base ${theme === "light"
        ? "border-slate-300 text-slate-700 hover:bg-slate-400/10"
        : "border-white/30 text-white/90 hover:bg-white/10"
        }`}
    >
      Ver promociones generales
    </button>
  </div>
);

interface VipBalanceCardProps {
  isNotVipMember: boolean;
  qrEnabledVip: boolean;
  mutedTone: string;
  panelTone: string;
  subPanelTone: string;
  pointsAvailable: number;
  isLoadingBalance: boolean;
  displayCategoryName: string;
  balanceError: string;
}

const VipBalanceCard: React.FC<VipBalanceCardProps> = ({
  isNotVipMember,
  qrEnabledVip,
  mutedTone,
  panelTone,
  subPanelTone,
  pointsAvailable,
  isLoadingBalance,
  displayCategoryName,
  balanceError,
}) => (
  <section
    className={`vip-panel rounded-[2rem] border p-4 md:p-5 ${panelTone}`}
  >
    <div
      className={`vip-subpanel rounded-[1.35rem] border px-5 py-2 md:px-6 md:py-2 ${subPanelTone}`}
    >
      {isNotVipMember ? (
        <div className="flex flex-col items-center justify-center gap-3 py-2 text-center">
          {qrEnabledVip ? (
            <FaQrcode
              className="text-brand-red text-[2.6rem]"
              aria-hidden="true"
            />
          ) : (
            <FaIdCard
              className="text-brand-red text-[2.6rem]"
              aria-hidden="true"
            />
          )}
          <div className="flex flex-col gap-2">
            <p className={`text-sm font-black uppercase tracking-[0.2em] ${mutedTone}`}>
              Club VIP
            </p>
            <h2 className="text-xl font-semibold md:text-2xl">
              Todavía no sos socio VIP
            </h2>
            {qrEnabledVip ? (
              <p className={`${mutedTone} max-w-[30rem] text-sm md:text-base`}>
                Escaneá el código QR para iniciar tu inscripción y acceder a beneficios exclusivos.
              </p>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-5 md:gap-8 items-center">
          <div className="flex min-w-0 flex-col items-start justify-center">
            <p
              className={`text-[0.85rem] md:text-sm font-black tracking-[0.04em] md:tracking-[0.06em] ${mutedTone}`}
            >
              PUNTOS DISPONIBLES
            </p>
            <p className="mt-3 text-[1.75rem] md:text-[2.5rem] font-black leading-none text-white">
              {isLoadingBalance
                ? "Cargando..."
                : pointsAvailable.toLocaleString("es-AR")}
            </p>
            <p className={`text-xs md:text-sm font-semibold ${mutedTone}`}>
              Para canjear ahora
            </p>
          </div>

          <div className="flex min-w-0 flex-col items-start justify-center">
            <p
              className={`text-[0.85rem] md:text-sm font-black tracking-[0.04em] md:tracking-[0.06em] ${mutedTone}`}
            >
              CATEGORÍA ACTUAL
            </p>
            <p className="mt-3 flex items-center gap-1.5 md:gap-2 text-[1.75rem] md:text-[2.5rem] font-black leading-none text-white">
              {isLoadingBalance ? "..." : displayCategoryName}
            </p>
            <p className={`text-xs md:text-sm font-semibold ${mutedTone}`}>
              Nivel máximo
            </p>
          </div>
        </div>
      )}

      {!isNotVipMember && (
        <div
          className={`mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold ${mutedTone}`}
        >
          {balanceError ? (
            <span className="text-brand-red">{balanceError}</span>
          ) : null}
        </div>
      )}
    </div>
  </section>
);

interface VipSignupQrPanelProps {
  mutedTone: string;
  subPanelTone: string;
  isSignupQrLoaded: boolean;
  onSignupQrLoad: () => void;
}

const VipSignupQrPanel: React.FC<VipSignupQrPanelProps> = ({
  mutedTone,
  subPanelTone,
  isSignupQrLoaded,
  onSignupQrLoad,
}) => (
  <div className={`vip-subpanel rounded-[1.6rem] border ${subPanelTone}`}>
    <div className="flex flex-col items-center justify-center gap-6 py-10 px-6 md:py-14">
      <p className={`text-sm font-black uppercase tracking-[0.25em] ${mutedTone}`}>
        inscripción Club VIP
      </p>
      <div className="relative flex h-[300px] w-[300px] items-center justify-center overflow-hidden rounded-2xl md:h-[400px] md:w-[400px] xl:h-[440px] xl:w-[440px]">
        <div className="absolute -inset-6 rounded-full bg-brand-red/10 blur-2xl" />
        {!isSignupQrLoaded ? (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/40">
            <FaCircleNotch className="text-4xl animate-spin text-white" />
          </div>
        ) : null}
        {!isSignupQrLoaded ? (
          <div className="absolute inset-0 z-10 bg-white/15 animate-pulse" />
        ) : null}
        <img
          src={VIP_SIGNUP_QR_IMAGE_SRC}
          alt=""
          aria-label="Código QR para inscripción Club VIP"
          onLoad={onSignupQrLoad}
          onError={onSignupQrLoad}
          className={`relative z-30 h-full w-full object-contain shadow-[0_8px_32px_rgba(0,0,0,0.22)] ${isSignupQrLoaded ? "opacity-100" : "opacity-0"
            }`}
        />
      </div>
      <p className={`text-center text-base md:text-lg font-medium max-w-[28rem] ${mutedTone}`}>
        Apuntá la cámara de tu celular al código para registrarte y empezar a sumar puntos.
      </p>
    </div>
  </div>
);

interface VipNonMemberPanelProps {
  mutedTone: string;
  subPanelTone: string;
  qrEnabledVip: boolean;
  isSignupQrLoaded: boolean;
  onSignupQrLoad: () => void;
}

const VipNonMemberPanel: React.FC<VipNonMemberPanelProps> = ({
  mutedTone,
  subPanelTone,
  qrEnabledVip,
  isSignupQrLoaded,
  onSignupQrLoad,
}) => {
  if (qrEnabledVip) {
    return (
      <VipSignupQrPanel
        mutedTone={mutedTone}
        subPanelTone={subPanelTone}
        isSignupQrLoaded={isSignupQrLoaded}
        onSignupQrLoad={onSignupQrLoad}
      />
    );
  }

  return (
    <div className={`vip-subpanel rounded-[1.6rem] border ${subPanelTone}`}>
      <div className="flex min-h-[300px] flex-col items-center justify-center gap-5 py-10 px-6 text-center md:min-h-[400px] md:py-14 xl:min-h-[440px]">
        <FaLocationDot
          className="text-brand-red text-[2.6rem]"
          aria-hidden="true"
        />
        <h2 className="text-xl font-semibold md:text-2xl">
          ¿Querés sumarte?
        </h2>
        <p className={`max-w-[34rem] text-lg font-semibold md:text-2xl ${mutedTone}`}>
          Acercate al stand de atención al público para inscribirte en el Club VIP.
        </p>
      </div>
    </div>
  );
};

interface VipProgressCardProps {
  panelTone: string;
  subPanelTone: string;
  infoPanelTone: string;
  mutedTone: string;
  theme: AppTheme;
  currentTier: VipTier;
  currentCategoryIndex: number;
  nextCategory: VipTier | null;
  pointsAccumulated: number;
  progressInCurrentTier: number;
  overallProgressPct: number;
  accumulatedValueColor: string;
  missingValueColor: string;
}

const VipProgressCard: React.FC<VipProgressCardProps> = ({
  panelTone,
  subPanelTone,
  infoPanelTone,
  mutedTone,
  theme,
  currentTier,
  currentCategoryIndex,
  nextCategory,
  pointsAccumulated,
  progressInCurrentTier,
  overallProgressPct,
  accumulatedValueColor,
  missingValueColor,
}) => (
  <div className={`vip-panel rounded-[2rem] border p-7 md:p-8 xl:p-10 ${panelTone}`}>
    <div className="flex items-center justify-between gap-4">
      <h2 className="text-3xl font-semibold md:text-4xl">
        Tu progreso
      </h2>
      <FaStar className="text-3xl text-brand-red-bright" />
    </div>

    <div className="mt-8 overflow-x-auto pb-2">
      <div
        className={`vip-subpanel rounded-[1.6rem] border p-6 md:p-7 ${subPanelTone}`}
      >
        <div className="relative min-w-[860px] px-2 pt-1">
          <div className="absolute left-[10%] right-[10%] top-[3.55rem] h-[4px] rounded-full bg-white/20" />
          <div
            className="absolute left-[10%] top-[3.55rem] h-[4px] rounded-full transition-[width] duration-500"
            style={{
              width: `${80 * (overallProgressPct / 100)}%`,
              background:
                "linear-gradient(90deg, var(--brand-red-core), var(--brand-red-bright))",
            }}
          />

          <div className="relative flex items-start justify-between">
            {VIP_CATEGORIES.map((category, index) => {
              const isCurrent = category.name === currentTier.name;
              const isPast = index < currentCategoryIndex;
              const active = isPast || isCurrent;
              const currentLabelColor = isCurrent
                ? getReadableTierColor(category.color, theme)
                : undefined;
              const iconShellClassName =
                theme === "light"
                  ? active
                    ? "bg-white border-slate-200"
                    : "bg-slate-100 border-slate-200"
                  : active
                    ? "bg-[#151515] border-white/15"
                    : "bg-[#101010] border-white/10";

              return (
                <div
                  key={category.name}
                  className="flex flex-col items-center"
                  style={{
                    width: `${100 / VIP_CATEGORIES.length}%`,
                  }}
                >
                  <span
                    className={`mb-2 text-[10px] md:text-xs font-semibold ${isCurrent ? "" : mutedTone
                      }`}
                    style={{
                      color: currentLabelColor,
                    }}
                  >
                    {category.min.toLocaleString("es-AR")}
                  </span>
                  <div
                    className={`vip-progress-node flex h-[3.5rem] w-[3.5rem] items-center justify-center rounded-full border shadow-[0_10px_24px_rgba(0,0,0,0.18)] transition-transform duration-200 ${iconShellClassName}`}
                    style={{
                      transform: isCurrent
                        ? "scale(1.08)"
                        : "scale(1)",
                      boxShadow: isCurrent
                        ? `0 0 0 2px ${theme === "light" ? "rgba(255,255,255,0.96)" : "rgba(8,8,8,0.94)"}, 0 0 0 4px ${category.color}`
                        : undefined,
                    }}
                  >
                    <FaFlag
                      aria-hidden="true"
                      className={
                        isCurrent ? "text-xl" : "text-[1.05rem]"
                      }
                      style={{
                        color: category.color,
                        opacity: 1,
                      }}
                    />
                  </div>

                  <span
                    className="mt-3 min-h-5 text-center font-bold uppercase leading-tight"
                    style={{
                      fontSize: isCurrent ? 12 : 11,
                      color: currentLabelColor,
                    }}
                  >
                    {category.name}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div
          className={`vip-subpanel mt-5 rounded-[1.2rem] border px-5 pt-3 pb-2 md:px-6 md:pt-3 md:pb-2 ${infoPanelTone}`}
        >
          <div className="flex items-center justify-center">
            <div
              className={`flex flex-col items-center ${nextCategory ? "flex-1" : "w-full"
                }`}
            >
              <span
                className={`mb-1 text-xs tracking-[0.04em] ${mutedTone}`}
              >
                Puntos acumulados
              </span>
              <span
                className="text-2xl font-black"
                style={{ color: accumulatedValueColor }}
              >
                {pointsAccumulated.toLocaleString("es-AR")}
              </span>
            </div>

            {nextCategory ? (
              <>
                <div className="mx-4 h-11 w-px bg-white/25" />

                <div className="flex flex-1 flex-col items-center">
                  <span
                    className={`mb-1 text-xs uppercase tracking-[0.12em] ${mutedTone}`}
                  >
                    Puntos faltantes para{" "}
                    <span
                      style={{
                        color: getReadableTierColor(
                          nextCategory.color,
                          theme,
                        ),
                      }}
                    >
                      {nextCategory.name}
                    </span>
                  </span>
                  <span
                    className="text-2xl font-black"
                    style={{
                      color: missingValueColor,
                    }}
                  >
                    {Math.max(
                      0,
                      nextCategory.min - pointsAccumulated,
                    ).toLocaleString("es-AR")}
                  </span>
                </div>
              </>
            ) : null}
          </div>

          <div className="h-2.5 overflow-hidden rounded-full bg-white/20">
            <div
              className="h-full rounded-full transition-[width] duration-500"
              style={{
                width: `${progressInCurrentTier}%`,
                backgroundColor: "#A40000",
              }}
            />
          </div>

        </div>
      </div>
    </div>
  </div>
);

interface VipDailyVisitCardProps {
  onCredit: () => void;
  variant: "crediting" | "credited" | "ready" | "disabled";
  clienteAccionDiaria: number | null;
  isRedeemCelebrating: boolean;
}

const VipDailyVisitCard: React.FC<VipDailyVisitCardProps> = ({
  onCredit,
  variant,
  clienteAccionDiaria,
  isRedeemCelebrating,
}) => {
  const isCrediting = variant === "crediting";
  const hasAlreadyCreditedToday = variant === "credited";
  const isReady = variant === "ready";

  return (
  <div className="space-y-6">
    <button
      type="button"
      onClick={onCredit}
      disabled={
        variant !== "ready" ||
        clienteAccionDiaria === null
      }
      className={`relative w-full flex items-center gap-5 rounded-[1.75rem] md:rounded-[2rem] px-6 py-6 md:px-7 md:py-7 text-left transition-colors min-h-[96px] ${isReady
        ? "vip-daily-btn kiosk-pressable text-white"
        : "vip-daily-btn--disabled cursor-not-allowed text-white/75"
        } ${isRedeemCelebrating ? "scale-[1.01]" : ""}`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-0 rounded-[inherit] transition-opacity duration-500 ${isRedeemCelebrating ? "opacity-100" : "opacity-0"
          }`}
        style={{
          background:
            "radial-gradient(circle at 50% 50%, rgba(255,255,255,0.14), rgba(255,255,255,0.04) 42%, rgba(255,255,255,0) 72%)",
        }}
      />
      <span className={`relative z-10 flex h-14 w-14 md:h-16 md:w-16 shrink-0 items-center justify-center rounded-full shadow-md ${isReady ? "bg-white text-brand-red" : "bg-white text-[#666666]"}`}>
        {isCrediting ? (
          <FaCircleNotch className="text-2xl md:text-3xl animate-spin" />
        ) : hasAlreadyCreditedToday ? (
          <FaCircleCheck className="text-2xl md:text-3xl" />
        ) : (
          <FaDollarSign className="text-2xl md:text-3xl" />
        )}
      </span>
      <span className="relative z-10 flex min-w-0 flex-col gap-0.5">
        <span
          className="text-lg md:text-xl font-black leading-tight"
          style={{ color: "#ffffff" }}
        >
          {isCrediting
            ? "Acreditando..."
            : hasAlreadyCreditedToday
              ? "Puntos acreditados para esta jornada"
              : "Sumá 150 puntos por jornada"}
        </span>
        <span
          className="text-sm md:text-base font-semibold"
          style={{ color: "rgba(255,255,255,0.95)" }}
        >
          {isCrediting
            ? "Una sola acreditación por jornada"
            : hasAlreadyCreditedToday
              ? "Ya sumaste tus puntos de la jornada"
              : "Una sola acreditación por jornada"}
        </span>
      </span>
      {!isCrediting && !hasAlreadyCreditedToday && (
        <span className="relative z-10 ml-auto flex shrink-0 items-center justify-center rounded-full bg-white px-3 py-1 text-xs md:text-sm font-black uppercase tracking-wider text-brand-red">
          +150
        </span>
      )}
    </button>
  </div>
  );
};

interface VipClubDashboard {
  backTap: ReturnType<typeof useTapCooldown>;
  firstNameOnly: string;
  isNotVipMember: boolean;
  clienteAccionDiaria: number | null;
  isLoadingBalance: boolean;
  balanceError: string;
  isSignupQrLoaded: boolean;
  isCrediting: boolean;
  isRedeemCelebrating: boolean;
  pointsAvailable: number;
  pointsAccumulated: number;
  currentTier: VipTier;
  currentCategoryIndex: number;
  displayCategoryName: string;
  nextCategory: VipTier | null;
  progressInCurrentTier: number;
  overallProgressPct: number;
  canShowDailyVisitCard: boolean;
  dailyVisitVariant: "crediting" | "credited" | "ready" | "disabled";
  panelTone: string;
  mutedTone: string;
  subPanelTone: string;
  infoPanelTone: string;
  accumulatedValueColor: string;
  missingValueColor: string;
  isResolvingVipStatus: boolean;
  onSignupQrLoad: () => void;
  onCreditDailyPoints: () => void;
}

function deriveFirstNameOnly(userName: string): string {
  const displayName =
    userName && userName.trim() && userName.trim() !== "Usuario"
      ? userName
      : "Socio VIP";
  const normalizedDisplayName = displayName
    .trim()
    .toLocaleLowerCase("es-AR")
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toLocaleUpperCase("es-AR") + word.slice(1))
    .join(" ");
  return normalizedDisplayName.split(/\s+/)[0] || normalizedDisplayName;
}

type VipTierView = {
  currentTier: VipTier;
  currentCategoryIndex: number;
  displayCategoryName: string;
  nextCategory: VipTier | null;
  progressInCurrentTier: number;
  overallProgressPct: number;
};

function buildVipTierView(
  memberCategory: string,
  pointsAccumulated: number,
): VipTierView {
  const currentTier =
    resolveTierByCategory(memberCategory) ?? VIP_CATEGORIES[0];
  const currentCategoryIndex = VIP_CATEGORIES.findIndex(
    (category) => category.name === currentTier.name,
  );
  const displayCategoryName = memberCategory || currentTier.name;
  const nextCategory = VIP_CATEGORIES[currentCategoryIndex + 1] ?? null;
  const currentTierRange = Math.max(1, currentTier.max - currentTier.min + 1);
  const progressInCurrentTier = Math.min(
    Math.max(
      ((pointsAccumulated - currentTier.min) / currentTierRange) * 100,
      0,
    ),
    100,
  );
  const overallSegments = Math.max(VIP_CATEGORIES.length - 1, 1);
  const overallProgressPct = Math.min(
    Math.max(
      (currentCategoryIndex / overallSegments) * 100,
      0,
    ),
    100,
  );
  return {
    currentTier,
    currentCategoryIndex,
    displayCategoryName,
    nextCategory,
    progressInCurrentTier,
    overallProgressPct,
  };
}

type VipPanelTones = {
  panelTone: string;
  mutedTone: string;
  subPanelTone: string;
  infoPanelTone: string;
  missingValueColor: string;
};

function getVipPanelTones(theme: AppTheme): VipPanelTones {
  const panelTone =
    theme === "light"
      ? "border-slate-300/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.96),rgba(244,247,255,0.92))] text-slate-900 shadow-[0_18px_44px_rgba(148,163,184,0.12)]"
      : "border-white/10 bg-[linear-gradient(180deg,rgba(22,22,22,0.95),rgba(10,10,10,0.97))] text-white shadow-[0_24px_60px_rgba(0,0,0,0.22)]";
  const mutedTone = theme === "light" ? "text-slate-600" : "text-white/85";
  const subPanelTone =
    theme === "light"
      ? "border-slate-200/80 bg-white/88 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]"
      : "border-white/10 bg-white/[0.04] shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]";
  const infoPanelTone =
    theme === "light"
      ? "border-slate-200/80 bg-slate-50/92"
      : "border-white/10 bg-white/[0.07]";
  const missingValueColor = theme === "dark" ? "#FFFFFF" : "#000000";
  return {
    panelTone,
    mutedTone,
    subPanelTone,
    infoPanelTone,
    missingValueColor,
  };
}

type DailyVisitVariant = "crediting" | "credited" | "ready" | "disabled";

function resolveDailyVisitVariant(options: {
  isCrediting: boolean;
  hasAlreadyCreditedToday: boolean;
  canCreditDailyPoints: boolean;
  isDailyVisitBusy: boolean;
}): DailyVisitVariant {
  if (options.isCrediting) {
    return "crediting";
  }
  if (options.hasAlreadyCreditedToday) {
    return "credited";
  }
  if (options.canCreditDailyPoints && !options.isDailyVisitBusy) {
    return "ready";
  }
  return "disabled";
}

function parseJsonText<T>(rawText: string): T {
  if (!rawText) {
    return {} as T;
  }
  try {
    return JSON.parse(rawText) as T;
  } catch {
    return {} as T;
  }
}

type VipBalanceLookupResult =
  | { outcome: "aborted" }
  | { outcome: "failed"; data: VipBalanceResponse }
  | { outcome: "success"; data: VipBalanceResponse };

async function fetchVipBalanceLookup(
  normalizedDni: string,
  signal?: AbortSignal,
): Promise<VipBalanceLookupResult> {
  const response = await fetch(
    `${API_V1_URL}/vip/balance/${normalizedDni}`,
    {
      headers: {
        Accept: "application/json",
        ...getAuthHeaders(),
      },
      signal,
    },
  );
  // El status se evalúa antes de consumir el body: fetch resuelve igual en
  // 4xx/5xx y leer primero trataría el payload de error como una respuesta
  // válida.
  if (!response.ok) {
    const data = parseJsonText<VipBalanceResponse>(await response.text());
    if (signal?.aborted) {
      return { outcome: "aborted" };
    }
    return { outcome: "failed", data };
  }
  const data = parseJsonText<VipBalanceResponse>(await response.text());
  if (signal?.aborted) {
    return { outcome: "aborted" };
  }
  return { outcome: "success", data };
}

function pickPartnerNumber(
  numeroSocio: number | undefined | null,
  normalizedDni: string,
): string {
  return numeroSocio !== undefined && numeroSocio !== null
    ? String(numeroSocio)
    : normalizedDni;
}

function pickClienteAccionDiaria(
  value: number | undefined | null,
): number | null {
  return value !== undefined && value !== null ? Number(value) : null;
}

function buildVipBalanceParentUpdate(
  data: VipBalanceResponse,
  normalizedDni: string,
  summary: VipBalanceSummary,
  memberCategory: string,
  clienteAccionDiaria: number | null,
): VipBalanceData {
  return {
    level: memberCategory || "CLASIC",
    points: summary.pointsAvailable,
    periodPoints: summary.pointsAccumulated,
    numeroSocio: data.numero_socio,
    categoria: data.categoria,
    clienteAccionDiaria: clienteAccionDiaria ?? 0,
    dni: String(data.dni || normalizedDni).trim(),
    balanceData: data.balance_data as Record<string, unknown> | undefined,
    isMember: data.code !== "NOT_VIP_MEMBER",
  };
}

function buildDailyCreditPayload(options: {
  totemId: number;
  userName: string;
  userDni: string;
  socioIdText: string;
  balanceDni: string;
  pointsAvailable: number;
}): CreditingPayload | null {
  const socioId = Number(options.socioIdText);
  if (!Number.isFinite(socioId) || socioId <= 0) {
    return null;
  }

  const sesionId = getKioskSessionId();
  if (!sesionId) {
    return null;
  }

  return {
    totem_id: getEffectiveTotemId(
      options.totemId,
      getBaseDomainTotemConfig().totemId,
    ),
    sesion_id: sesionId,
    socio_id: socioId,
    puntos_carga: DAILY_POINTS_CREDIT_AMOUNT,
    motivo: DAILY_POINTS_CREDIT_REASON,
    dni: options.balanceDni || options.userDni.trim(),
    nombre_cliente: options.userName.trim(),
    puntos_antes: options.pointsAvailable,
  };
}

function useVipClubBalance(options: {
  userDni: string;
  vipBalance?: VipBalanceData | null;
  onUpdateVipBalance?: (updated: VipBalanceData) => void;
}): {
  isNotVipMember: boolean;
  isVipStatusResolved: boolean;
  memberCategory: string;
  clienteAccionDiaria: number | null;
  balanceSummary: VipBalanceSummary;
  isLoadingBalance: boolean;
  balanceError: string;
  isVipStatusMinDelayDone: boolean;
  isSignupQrLoaded: boolean;
  onSignupQrLoad: () => void;
  loadVipBalance: (signal?: AbortSignal) => Promise<void>;
  partnerNumberRef: { current: string };
  balanceDniRef: { current: string };
} {
  const { userDni, vipBalance, onUpdateVipBalance } = options;
  const partnerNumberRef = React.useRef<string>("");
  // The Home screen already resolves the balance before navigating here.
  // A non-member response intentionally has no balance_data, but it is still
  // a completed lookup and must not trigger another request or the blocking
  // status overlay.
  const hasPreloadedBalance = Boolean(vipBalance);
  const [balanceState, dispatchBalance] = React.useReducer(
    vipBalanceReducer,
    EMPTY_VIP_BALANCE_STATE,
    (initial) => ({
      ...initial,
      isVipStatusResolved: hasPreloadedBalance,
    }),
  );
  const {
    isNotVipMember,
    isVipStatusResolved,
    memberCategory,
    clienteAccionDiaria,
    balanceSummary,
  } = balanceState;
  const [isLoadingBalance, setIsLoadingBalance] = React.useState(false);
  const [balanceError, setBalanceError] = React.useState<string>("");
  const [isVipStatusMinDelayDone, setIsVipStatusMinDelayDone] = React.useState(hasPreloadedBalance);
  const [isSignupQrLoaded, setIsSignupQrLoaded] = React.useState(false);
  const balanceDniRef = React.useRef<string>("");
  const cancelVipStatusDelayRef = React.useRef<(() => void) | null>(null);

  const applyBalanceResponse = React.useCallback(
    (data: VipBalanceResponse, normalizedDni: string, skipParentUpdate = false) => {
      partnerNumberRef.current = pickPartnerNumber(
        data.numero_socio,
        normalizedDni,
      );
      balanceDniRef.current = String(data.dni || normalizedDni).trim();
      const normCat = normalizeMemberCategory(data.categoria);
      const actionDiaria = pickClienteAccionDiaria(data.cliente_accion_diaria);

      const summary = buildBalanceSummary(data.balance_data);
      dispatchBalance({
        type: "APPLY_BALANCE",
        payload: {
          isNotVipMember: data.code === "NOT_VIP_MEMBER",
          memberCategory: normCat,
          clienteAccionDiaria: actionDiaria,
          balanceSummary: summary,
        },
      });

      if (onUpdateVipBalance && !skipParentUpdate) {
        onUpdateVipBalance(
          buildVipBalanceParentUpdate(
            data,
            normalizedDni,
            summary,
            normCat,
            actionDiaria,
          ),
        );
      }
    },
    [onUpdateVipBalance],
  );

  const applyPreloadedBalance = React.useCallback(
    (balance: VipBalanceData, normalizedDni: string) => {
      const data: VipBalanceResponse = {
        code: balance.isMember === false ? "NOT_VIP_MEMBER" : undefined,
        numero_socio: balance.numeroSocio,
        dni: balance.dni || normalizedDni,
        categoria: balance.categoria,
        cliente_accion_diaria: balance.clienteAccionDiaria,
        balance_data: balance.balanceData as VipBalanceResponse["balance_data"],
      };
      applyBalanceResponse(data, normalizedDni, true);
      setIsVipStatusMinDelayDone(true);
    },
    [applyBalanceResponse],
  );

  const resetBalanceState = React.useCallback(() => {
    partnerNumberRef.current = "";
    dispatchBalance({ type: "RESET" });
    setIsSignupQrLoaded(false);
    balanceDniRef.current = "";
  }, []);

  const loadVipBalance = React.useCallback(
    async (signal?: AbortSignal) => {
      const normalizedDni = userDni.trim();
      console.log("Cargando balance VIP para DNI:", normalizedDni);
      if (!normalizedDni) {
        resetBalanceState();
        setBalanceError("Escanea un DNI válido para consultar balance.");
        setIsLoadingBalance(false);
        return;
      }

      if (!isVipBalanceApiEnabledForSite()) {
        resetBalanceState();
        setIsLoadingBalance(false);
        return;
      }

      setIsLoadingBalance(true);
      setBalanceError("");
      setIsVipStatusMinDelayDone(false);
      cancelVipStatusDelayRef.current?.();
      cancelVipStatusDelayRef.current = scheduleTimeout(() => {
        setIsVipStatusMinDelayDone(true);
      }, VIP_STATUS_MIN_LOADING_MS);

      try {
        const result = await fetchVipBalanceLookup(normalizedDni, signal);

        if (result.outcome === "aborted") {
          return;
        }

        if (result.outcome === "failed") {
          if (result.data.code === "NOT_VIP_MEMBER") {
            applyBalanceResponse(result.data, normalizedDni);
            setBalanceError("");
            return;
          }
          resetBalanceState();
          dispatchBalance({ type: "MARK_RESOLVED" });
          setBalanceError("No pudimos obtener el balance del socio.");
          return;
        }

        applyBalanceResponse(result.data, normalizedDni);
      } catch (error) {
        if (signal?.aborted) return;
        console.error("Error al obtener balance VIP:", error);
        resetBalanceState();
        dispatchBalance({ type: "MARK_RESOLVED" });
        setBalanceError("Error de conexión al consultar balance.");
      } finally {
        setIsLoadingBalance(false);
      }
    },
    [applyBalanceResponse, resetBalanceState, userDni],
  );

  React.useEffect(() => {
    const normalizedDni = userDni.trim();
    if (vipBalance) {
      applyPreloadedBalance(vipBalance, normalizedDni);
      return;
    }

    const abortController = new AbortController();
    void loadVipBalance(abortController.signal);
    return () => {
      abortController.abort();
      cancelVipStatusDelayRef.current?.();
    };
  }, [userDni, vipBalance, applyPreloadedBalance, loadVipBalance]);

  return {
    isNotVipMember,
    isVipStatusResolved,
    memberCategory,
    clienteAccionDiaria,
    balanceSummary,
    isLoadingBalance,
    balanceError,
    isVipStatusMinDelayDone,
    isSignupQrLoaded,
    onSignupQrLoad: () => setIsSignupQrLoaded(true),
    loadVipBalance,
    partnerNumberRef,
    balanceDniRef,
  };
}

function useVipCrediting(options: {
  totemId: number;
  userName: string;
  userDni: string;
  pointsAvailable: number;
  canCreditDailyPoints: boolean;
  canShowDailyVisitCard: boolean;
  isLoadingBalance: boolean;
  loadVipBalance: (signal?: AbortSignal) => Promise<void>;
  partnerNumberRef: { current: string };
  balanceDniRef: { current: string };
}): {
  isCrediting: boolean;
  isRedeemCelebrating: boolean;
  handleCreditDailyPoints: () => Promise<void>;
} {
  const {
    totemId,
    userName,
    userDni,
    pointsAvailable,
    canCreditDailyPoints,
    canShowDailyVisitCard,
    isLoadingBalance,
    loadVipBalance,
    partnerNumberRef,
    balanceDniRef,
  } = options;
  const [isCrediting, setIsCrediting] = React.useState(false);
  const [isRedeemCelebrating, setIsRedeemCelebrating] = React.useState(false);
  const isDailyVisitBusy = isLoadingBalance || isCrediting;

  const handleCreditDailyPoints = async () => {
    if (
      !canCreditDailyPoints ||
      isDailyVisitBusy ||
      !canShowDailyVisitCard
    ) {
      return;
    }

    const payload = buildDailyCreditPayload({
      totemId,
      userName,
      userDni,
      socioIdText: partnerNumberRef.current,
      balanceDni: balanceDniRef.current,
      pointsAvailable,
    });
    if (!payload) {
      return;
    }

    setIsCrediting(true);

    try {
      const response = await fetch(`${API_V1_URL}/crediting`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        return;
      }

      const data = parseJsonText<CreditingResponse>(await response.text());

      if (data.ok === false) {
        return;
      }

      await new Promise((resolve) =>
        window.setTimeout(resolve, DAILY_CREDIT_MIN_LOADING_MS),
      );
      setIsRedeemCelebrating(true);
      await loadVipBalance();
    } catch (error) {
      console.error("Error al acreditar puntos VIP:", error);
    } finally {
      setIsCrediting(false);
    }
  };

  React.useEffect(() => {
    if (!isRedeemCelebrating) return;
    const timeoutId = window.setTimeout(() => {
      setIsRedeemCelebrating(false);
    }, 900);
    return () => window.clearTimeout(timeoutId);
  }, [isRedeemCelebrating]);

  return { isCrediting, isRedeemCelebrating, handleCreditDailyPoints };
}

function useVipClubDashboard(options: {
  userName: string;
  userDni: string;
  totemId: number;
  theme: AppTheme;
  vipBalance?: VipBalanceData | null;
  onUpdateVipBalance?: (updated: VipBalanceData) => void;
}): VipClubDashboard {
  const { userName, userDni, totemId, theme, vipBalance, onUpdateVipBalance } =
    options;
  const backTap = useTapCooldown();

  const {
    isNotVipMember,
    isVipStatusResolved,
    memberCategory,
    clienteAccionDiaria,
    balanceSummary,
    isLoadingBalance,
    balanceError,
    isVipStatusMinDelayDone,
    isSignupQrLoaded,
    onSignupQrLoad,
    loadVipBalance,
    partnerNumberRef,
    balanceDniRef,
  } = useVipClubBalance({ userDni, vipBalance, onUpdateVipBalance });

  const firstNameOnly = deriveFirstNameOnly(userName);

  const pointsAvailable = balanceSummary.pointsAvailable;
  const pointsAccumulated = balanceSummary.pointsAccumulated;
  const {
    currentTier,
    currentCategoryIndex,
    displayCategoryName,
    nextCategory,
    progressInCurrentTier,
    overallProgressPct,
  } = buildVipTierView(memberCategory, pointsAccumulated);
  const canShowDailyVisitCard = isEligibleForDailyVisit(memberCategory);
  // El backend debe enviar cliente_accion_diaria basado en el día operativo
  // de la sala (7:00 a 6:59 del día siguiente). El frontend solo interpreta
  // el flag: 0 = aún no cargó en la jornada actual, 1 = ya cargó.
  const canCreditDailyPoints = clienteAccionDiaria === 0;
  const hasAlreadyCreditedToday = clienteAccionDiaria === 1;

  const { isCrediting, isRedeemCelebrating, handleCreditDailyPoints } =
    useVipCrediting({
      totemId,
      userName,
      userDni,
      pointsAvailable,
      canCreditDailyPoints,
      canShowDailyVisitCard,
      isLoadingBalance,
      loadVipBalance,
      partnerNumberRef,
      balanceDniRef,
    });

  const isDailyVisitBusy = isLoadingBalance || isCrediting;

  const {
    panelTone,
    mutedTone,
    subPanelTone,
    infoPanelTone,
    missingValueColor,
  } = getVipPanelTones(theme);
  const accumulatedValueColor = getReadableTierColor(currentTier.color, theme);
  const isResolvingVipStatus =
    !isVipStatusResolved || (isLoadingBalance && !isVipStatusMinDelayDone);

  const dailyVisitVariant = resolveDailyVisitVariant({
    isCrediting,
    hasAlreadyCreditedToday,
    canCreditDailyPoints,
    isDailyVisitBusy,
  });

  return {
    backTap,
    firstNameOnly,
    isNotVipMember,
    clienteAccionDiaria,
    isLoadingBalance,
    balanceError,
    isSignupQrLoaded,
    isCrediting,
    isRedeemCelebrating,
    pointsAvailable,
    pointsAccumulated,
    currentTier,
    currentCategoryIndex,
    displayCategoryName,
    nextCategory,
    progressInCurrentTier,
    overallProgressPct,
    canShowDailyVisitCard,
    dailyVisitVariant,
    panelTone,
    mutedTone,
    subPanelTone,
    infoPanelTone,
    accumulatedValueColor,
    missingValueColor,
    isResolvingVipStatus,
    onSignupQrLoad,
    onCreditDailyPoints: () => void handleCreditDailyPoints(),
  };
}

const VipStatusOverlay: React.FC = () => (
  <div className="absolute inset-0 z-[120] flex items-center justify-center bg-black/45 backdrop-blur-sm">
    <StatusLoader
      className="vip-balance-status-loader"
      icon={<FaStar className="status-loader__icon" />}
      title={"CONSULTANDO\nBALANCE"}
      subtitle="Club VIP"
      overlay
      size="large"
      showProgress
      showDots
    />
  </div>
);

export const VipClubScreen: React.FC<VipClubScreenProps> = ({
  userName,
  userDni,
  totemId,
  onBack,
  onOpenPromotions,
  onClearScanData,
  hasScanData,
  secondsLeft,
  isLingering,
  theme,
  vipBalance,
  onUpdateVipBalance,
  qrEnabledVip,
}) => {
  const {
    backTap,
    firstNameOnly,
    isNotVipMember,
    clienteAccionDiaria,
    isLoadingBalance,
    balanceError,
    isSignupQrLoaded,
    isRedeemCelebrating,
    pointsAvailable,
    pointsAccumulated,
    currentTier,
    currentCategoryIndex,
    displayCategoryName,
    nextCategory,
    progressInCurrentTier,
    overallProgressPct,
    canShowDailyVisitCard,
    dailyVisitVariant,
    panelTone,
    mutedTone,
    subPanelTone,
    infoPanelTone,
    accumulatedValueColor,
    missingValueColor,
    isResolvingVipStatus,
    onSignupQrLoad,
    onCreditDailyPoints,
  } = useVipClubDashboard({
    userName,
    userDni,
    totemId,
    theme,
    vipBalance,
    onUpdateVipBalance,
  });
  return (
    <div className="kiosk-page raffle-page relative flex min-h-0 flex-col">
      {isResolvingVipStatus ? <VipStatusOverlay /> : null}
      <VipClubHeader
        onBack={onBack}
        backTap={backTap}
        secondsLeft={secondsLeft}
        isLingering={isLingering}
        onClearScanData={onClearScanData}
        hasScanData={hasScanData}
      />

      <div className="relative flex-1 min-h-0">
        <div className="absolute inset-0 pointer-events-none opacity-90">
          <div className="absolute -top-16 left-1/2 size-64 -translate-x-1/2 rounded-full bg-brand-red/15 blur-3xl" />
          <div className="absolute bottom-8 right-8 size-56 rounded-full bg-amber-400/10 blur-3xl" />
        </div>

        <div className="relative z-10 flex flex-1 min-h-0 flex-col xl:flex-row xl:gap-12 2xl:gap-16">
          <VipClubSidebar
            firstNameOnly={firstNameOnly}
            onOpenPromotions={onOpenPromotions}
            theme={theme}
          />

          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-6 pr-2 pb-[16rem] md:pb-[18rem] xl:kiosk-bottom-safe xl:pb-[20rem]">
            <VipBalanceCard
              isNotVipMember={isNotVipMember}
              qrEnabledVip={qrEnabledVip}
              mutedTone={mutedTone}
              panelTone={panelTone}
              subPanelTone={subPanelTone}
              pointsAvailable={pointsAvailable}
              isLoadingBalance={isLoadingBalance}
              displayCategoryName={displayCategoryName}
              balanceError={balanceError}
            />

            <section
              className={`grid grid-cols-1 gap-6 md:gap-7 ${canShowDailyVisitCard && !isNotVipMember ? "xl:grid-cols-[1fr_0.85fr]" : ""
                }`}
            >
              {isNotVipMember ? (
                <div className={`vip-panel rounded-[2rem] border p-7 md:p-8 xl:p-10 ${panelTone}`}>
                  <VipNonMemberPanel
                    mutedTone={mutedTone}
                    subPanelTone={subPanelTone}
                    qrEnabledVip={qrEnabledVip}
                    isSignupQrLoaded={isSignupQrLoaded}
                    onSignupQrLoad={onSignupQrLoad}
                  />
                </div>
              ) : (
                <VipProgressCard
                  panelTone={panelTone}
                  subPanelTone={subPanelTone}
                  infoPanelTone={infoPanelTone}
                  mutedTone={mutedTone}
                  theme={theme}
                  currentTier={currentTier}
                  currentCategoryIndex={currentCategoryIndex}
                  nextCategory={nextCategory}
                  pointsAccumulated={pointsAccumulated}
                  progressInCurrentTier={progressInCurrentTier}
                  overallProgressPct={overallProgressPct}
                  accumulatedValueColor={accumulatedValueColor}
                  missingValueColor={missingValueColor}
                />
              )}

              {!isResolvingVipStatus && canShowDailyVisitCard && !isNotVipMember ? (
                <VipDailyVisitCard
                  onCredit={onCreditDailyPoints}
                  variant={dailyVisitVariant}
                  clienteAccionDiaria={clienteAccionDiaria}
                  isRedeemCelebrating={isRedeemCelebrating}
                />
              ) : null}
            </section>
          </div>
        </div>
      </div>
      <style>{`
        @keyframes vip-prize-pop {
          0% {
            transform: scale(0.96);
            letter-spacing: 0.12em;
            opacity: 0.72;
            filter: drop-shadow(0 0 0 rgba(255,255,255,0));
          }
          38% {
            transform: scale(1.06);
            letter-spacing: 0.135em;
            opacity: 1;
            filter: drop-shadow(0 0 16px rgba(255,255,255,0.26));
          }
          72% {
            transform: scale(1.015);
            letter-spacing: 0.125em;
            filter: drop-shadow(0 0 9px rgba(255,255,255,0.16));
          }
          100% {
            transform: scale(1);
            letter-spacing: 0.12em;
            opacity: 1;
            filter: drop-shadow(0 0 0 rgba(255,255,255,0));
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .animate-\\[vip-prize-pop_900ms_cubic-bezier\\(0\\.22\\,1\\,0\\.36\\,1\\)\\] {
            animation: none !important;
          }
        }
      `}</style>
    </div>
  );
};
