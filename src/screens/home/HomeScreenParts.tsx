import React from "react";
import {
  FaAngleDown,
  FaCircleCheck,
  FaCircleNotch,
  FaChevronRight,
  FaGift,
  FaListCheck,
  FaLock,
} from "react-icons/fa6";
import { CountdownTimer } from "../../components/CountdownTimer";
import { FEATURE_FLAGS } from "../../config/featureFlags";
import { type ClientData, type VipBalanceData } from "../../hooks/useClientApi";
import { useTapCooldown } from "../../hooks/useTapCooldown";
import {
  getHomeActionStateClass,
  getVipActionCopy,
} from "./vipActionCopy";
import {
  AVAILABLE_DOMAIN_NAMES,
  type AvailableDomainName,
  getDomainInfo,
  isDevDomainSwitcherEnabled,
} from "../../utils/domainInfo";

function toTitleCase(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("es-AR")
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toLocaleUpperCase("es-AR") + word.slice(1))
    .join(" ");
}

function formatVipPoints(n: number) {
  return n.toLocaleString("es-AR", { maximumFractionDigits: 0 });
}

type CardTheme = {
  bg: string;           // card gradient
  glow: string;         // radial glow color
  badgeBg: string;      // badge background
  badgeText: string;    // badge text color
  icon: string;         // icon/symbol in badge
  pointsColor: string;  // "Puntos disponibles" value color
  periodColor: string;  // "Este período" value color
};

const CARD_THEMES: Record<string, CardTheme> = {
  CLASIC: {
    bg: "linear-gradient(145deg, #2A0505 0%, #180303 60%, #0C0101 100%)",
    glow: "rgba(254,0,0,0.15)",
    badgeBg: "#FE0000", badgeText: "#ffffff",
    icon: "★",
    pointsColor: "#ffffff",
    periodColor: "#FFC1C1",
  },
  GOLD: {
    bg: "linear-gradient(145deg, #2E1F05 0%, #1A1003 60%, #0D0801 100%)",
    glow: "rgba(200,169,78,0.18)",
    badgeBg: "#A98F44", badgeText: "#ffffff",
    icon: "♦",
    pointsColor: "#ffffff",
    periodColor: "#F3E1C5",
  },
  PLATINO: {
    bg: "linear-gradient(145deg, #141820 0%, #0C1018 60%, #060810 100%)",
    glow: "rgba(180,190,210,0.15)",
    badgeBg: "#8A96A8", badgeText: "#ffffff",
    icon: "◈",
    pointsColor: "#ffffff",
    periodColor: "#D1E2F2",
  },
  BLACK: {
    bg: "linear-gradient(145deg, #141414 0%, #0A0A0A 60%, #020202 100%)",
    glow: "rgba(255,255,255,0.08)",
    badgeBg: "#333333", badgeText: "#ffffff",
    icon: "▲",
    pointsColor: "#ffffff",
    periodColor: "#E5E7EB",
  },
  DIAMOND: {
    bg: "linear-gradient(145deg, #021A1A 0%, #011010 60%, #000A0A 100%)",
    glow: "rgba(10,186,181,0.20)",
    badgeBg: "#0ABAB5", badgeText: "#ffffff",
    icon: "◆",
    pointsColor: "#ffffff",
    periodColor: "#ACFAF6",
  },
  // Neutral base tier. Used as the fallback for any level the backend sends
  // that isn't one of the five tiers above, so an unrecognised or STANDARD
  // member is never shown a gold card promising status they don't have.
  STANDARD: {
    bg: "linear-gradient(145deg, #1C1C20 0%, #121215 60%, #0A0A0C 100%)",
    glow: "rgba(255,255,255,0.05)",
    badgeBg: "#4A4A4E", badgeText: "#ffffff",
    icon: "●",
    pointsColor: "#ffffff",
    periodColor: "#D1D5DB",
  },
};

export type ThemeMode = "dark" | "light";

type HomeHeaderProps = {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onClearScanData: () => void;
  hasScanData: boolean;
  secondsLeft?: number;
  isLingering?: boolean;
  hasAcceptedTerms: boolean;
  domainName: string;
  onDevDomainChange?: (domainName: AvailableDomainName) => void;
};

export const HomeHeader = React.memo(function HomeHeader({
  theme,
  onToggleTheme,
  onClearScanData,
  hasScanData,
  secondsLeft,
  isLingering,
  hasAcceptedTerms,
  domainName,
  onDevDomainChange,
}: HomeHeaderProps) {
  void theme;
  void onToggleTheme;
  const showDevDomainSwitch =
    FEATURE_FLAGS.devDomainCard &&
    isDevDomainSwitcherEnabled() &&
    Boolean(onDevDomainChange);

  return (
    <header className="relative z-[80] grid grid-cols-[170px_minmax(0,1fr)_170px] md:grid-cols-[220px_minmax(0,1fr)_220px] items-center mb-6 md:mb-8 xl:mb-4 h-[110px] md:h-[120px] xl:h-[144px] shrink-0">
      <div className="flex justify-start">
        {showDevDomainSwitch ? (
          <div className="rounded-[1.4rem] border border-white/10 bg-black/20 px-3 py-2 shadow-[0_8px_18px_rgba(0,0,0,0.18)] backdrop-blur">
            <p className="mb-2 text-[0.58rem] font-black uppercase tracking-[0.24em] text-white/65">
              Dev Domain
            </p>
            <div className="flex gap-2">
              {AVAILABLE_DOMAIN_NAMES.map((option) => {
                const isActive = option === domainName;
                const label =
                  option === "oasispilar"
                    ? "Pilar"
                    : option === "oasiszarate"
                      ? "Zarate"
                      : "NCA";

                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => onDevDomainChange?.(option)}
                    className={`kiosk-pressable rounded-full px-3 py-2 text-[0.62rem] font-black uppercase tracking-[0.18em] transition-all ${
                      isActive
                        ? "bg-[linear-gradient(180deg,#f4ddb2_0%,#e6bf77_100%)] text-[#4a0d14]"
                        : "border border-white/12 bg-white/6 text-white/78"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>

      <div aria-hidden="true" />

      <div className="relative z-[90] flex justify-end items-start pt-1">
        {hasAcceptedTerms && secondsLeft !== undefined && secondsLeft <= 15 && (
          <CountdownTimer
            secondsLeft={secondsLeft}
            isLingering={isLingering}
            onClearScanData={onClearScanData}
            hasScanData={hasScanData}
            className="timer-widget--home"
          />
        )}
      </div>
    </header>
  );
});

type HomeHeroScanCardProps = {
  isScanned: boolean;
  isDniOk: boolean;
  scannedUser: ClientData | null;
  vipBalance?: VipBalanceData | null;
  isVipEnabled?: boolean;
  /** Tras escaneo: /vip/balance aún en vuelo (cliente ya visible). */
  isVipBalancePending?: boolean;
};

function HomeHeroVipBalancePendingSection() {
  return (
    <div
      className="flex items-start gap-4 md:gap-6"
      role="status"
      aria-live="polite"
      aria-label="Consultando puntos Club VIP"
    >
      <div className="flex-1 flex flex-col gap-2">
        <span className="text-[10px] md:text-xs text-white/75 uppercase tracking-widest font-semibold">
          Puntos disponibles
        </span>
        <span className="h-8 md:h-10 w-28 md:w-36 rounded-lg bg-white/15 animate-pulse" />
      </div>
      <div className="w-px self-stretch bg-white/[0.12]" />
      <div className="flex-1 flex flex-col gap-2">
        <span className="text-[10px] md:text-xs text-white/75 uppercase tracking-widest font-semibold">
          Este período
        </span>
        <span className="h-7 md:h-9 w-24 md:w-32 rounded-lg bg-white/15 animate-pulse" />
      </div>
      <FaCircleNotch
        aria-hidden="true"
        className="flex-shrink-0 self-center text-2xl md:text-3xl text-white/55 animate-spin"
      />
    </div>
  );
}

export const HomeHeroScanCard = React.memo(function HomeHeroScanCard({
  isScanned,
  isDniOk,
  scannedUser,
  vipBalance,
  isVipEnabled = true,
  isVipBalancePending = false,
}: HomeHeroScanCardProps) {
  void isScanned;
  const { brandName } = getDomainInfo();

  const fullName = scannedUser
    ? toTitleCase(`${scannedUser.firstName || ""} ${scannedUser.lastName || ""}`)
    : "";

  if (isDniOk && vipBalance && isVipEnabled) {
    const theme = CARD_THEMES[vipBalance.level] ?? CARD_THEMES.STANDARD;

    return (
      <div className="w-full flex flex-col shrink-0 gap-2">
        {/* ✓ IDENTIDAD VERIFICADA */}
        <div className="flex items-center justify-center gap-2 text-[#2FAE64] font-bold text-sm md:text-base tracking-widest">
          <FaCircleCheck className="text-base md:text-lg" />
          IDENTIDAD VERIFICADA
        </div>

        {/* Themed VIP card */}
        <div
          className="home-hero-scan-card relative w-full overflow-hidden rounded-[2rem] md:rounded-[2.5rem] text-white"
          style={{ background: theme.bg }}
        >
          {/* Category glow */}
          <div
            className="absolute top-0 left-0 w-56 h-56 rounded-full pointer-events-none"
            style={{ background: `radial-gradient(circle, ${theme.glow} 0%, transparent 70%)` }}
          />

          <div className="relative z-10 p-6 md:p-8 flex flex-col gap-5 md:gap-6 min-h-[260px] md:min-h-[320px]">
            {/* Top row: level badge + logo (no box) */}
            <div className="flex items-center justify-between">
              <div
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-full font-black text-sm md:text-base tracking-widest shadow-md uppercase"
                style={{ background: theme.badgeBg, color: theme.badgeText }}
              >
                <span className="text-base leading-none">{theme.icon}</span>
                {vipBalance.level}
              </div>
              {/* Logo only — no container box */}
              <img
                src="/assets/images/cvip.png"
                alt="Club VIP"
                className="h-10 md:h-12 w-auto object-contain opacity-90"
              />
            </div>

            {/* User info */}
            <div className="flex flex-col gap-1">
              <h2 className="text-3xl md:text-4xl font-black leading-tight text-[#ffffff]">
                {fullName ? `Hola, ${fullName}` : "Bienvenido"}
              </h2>
              <p className="text-sm md:text-base text-white/85 font-semibold tracking-wide">
                DNI {scannedUser?.dni} &middot; Socio Club VIP
              </p>
            </div>

            {/* Divider */}
            <div className="w-full h-px bg-white/25" />

            {/* Points row */}
            <div className="flex items-start">
              <div className="flex-1 flex flex-col gap-1">
                <span className="text-[10px] md:text-xs text-white/75 uppercase tracking-widest font-semibold">
                  Puntos disponibles
                </span>
                <span
                  className="text-2xl md:text-4xl font-black leading-none"
                  style={{ color: theme.pointsColor }}
                >
                  {formatVipPoints(vipBalance.points)}
                </span>
              </div>
              <div className="w-px self-stretch bg-white/[0.12] mx-5 md:mx-7" />
              <div className="flex-1 flex flex-col gap-1">
                <span className="text-[10px] md:text-xs text-white/75 uppercase tracking-widest font-semibold">
                  Este período
                </span>
                <span
                  className="text-xl md:text-3xl font-bold leading-none"
                  style={{ color: theme.periodColor }}
                >
                  +{formatVipPoints(vipBalance.periodPoints)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (isDniOk && isVipEnabled && isVipBalancePending && !vipBalance) {
    return (
      <div className="w-full flex flex-col shrink-0 gap-2">
        <div className="flex items-center justify-center gap-2 text-[#2FAE64] font-bold text-sm md:text-base tracking-widest">
          <FaCircleCheck className="text-base md:text-lg" />
          IDENTIDAD VERIFICADA
        </div>

        <div className="home-hero-scan-card relative w-full overflow-hidden rounded-[2.2rem] md:rounded-[3rem] bg-[radial-gradient(circle_at_30%_0%,rgba(255,255,255,0.08),transparent_55%),linear-gradient(155deg,#2A2A2E_0%,#161618_100%)] text-white shrink-0">
          <div className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-white/8 pointer-events-none" />
          <div className="absolute -bottom-32 -left-32 w-80 h-80 rounded-full bg-white/8 pointer-events-none" />

          <div className="relative z-10 p-6 md:p-8 flex flex-col gap-5 md:gap-6 min-h-[260px] md:min-h-[320px]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#4A4A4E] text-white/90 font-black text-sm md:text-base tracking-widest shadow-md uppercase">
                Cliente
              </div>
              <img
                src="/assets/images/cvip.png"
                alt="Club VIP"
                className="h-10 md:h-12 w-auto object-contain opacity-50"
              />
            </div>

            <div className="flex flex-col gap-1">
              <h2 className="text-3xl md:text-4xl font-black leading-tight text-[#ffffff]">
                {fullName ? `Hola, ${fullName}` : `Hola, ${scannedUser?.firstName || "Cliente"}`}
              </h2>
              <p className="text-sm md:text-base text-white/70 font-semibold tracking-wide">
                DNI {scannedUser?.dni}
              </p>
              <p className="text-xs md:text-sm text-white/55 font-semibold tracking-wide mt-0.5">
                Consultando Club VIP…
              </p>
            </div>

            <div className="w-full h-px bg-white/20" />
            <HomeHeroVipBalancePendingSection />
          </div>
        </div>
      </div>
    );
  }

  if (isDniOk && (!vipBalance || !isVipEnabled)) {
    return (
      <div className="home-hero-scan-card relative w-full overflow-hidden rounded-[2.2rem] md:rounded-[3rem] bg-[radial-gradient(circle_at_30%_0%,rgba(255,255,255,0.08),transparent_55%),linear-gradient(155deg,#2A2A2E_0%,#161618_100%)] text-white shrink-0">
        <div className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-white/8 pointer-events-none" />
        <div className="absolute -bottom-32 -left-32 w-80 h-80 rounded-full bg-white/8 pointer-events-none" />

        <div className="relative z-10 p-6 md:p-8 flex flex-col gap-5 md:gap-6 min-h-[260px] md:min-h-[320px]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#4A4A4E] text-white/90 font-black text-sm md:text-base tracking-widest shadow-md uppercase">
              Cliente
            </div>
            {isVipEnabled && (
              <img
                src="/assets/images/cvip.png"
                alt="Club VIP"
                className="h-10 md:h-12 w-auto object-contain opacity-30"
              />
            )}
          </div>

          <div className="flex flex-col gap-1">
            <h2 className="text-3xl md:text-4xl font-black leading-tight text-[#ffffff]">
              Hola, {scannedUser?.firstName || "Cliente"}
            </h2>
            <p className="text-sm md:text-base text-white/70 font-semibold tracking-wide">
              DNI {scannedUser?.dni}
            </p>
          </div>

          {isVipEnabled && (
            <>
              <div className="w-full h-px bg-white/20" />

              <div className="flex flex-col items-center gap-3 animate-prompt-bob">
                <p className="text-sm md:text-base text-white/70 font-semibold text-center leading-relaxed">
                  Hacete socio tocando el botón
                </p>
                <div className="flex gap-2 text-white/40 text-xl md:text-2xl">
                  <FaAngleDown />
                  <FaAngleDown />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="home-hero-scan-card home-hero-scan-card--default relative w-full overflow-hidden rounded-[2.2rem] md:rounded-[3rem] text-white shrink-0">
      <div className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-white/10 pointer-events-none" />
      <div className="absolute -bottom-32 -left-32 w-80 h-80 rounded-full bg-white/10 pointer-events-none" />

      <div className="relative z-10 flex flex-col items-center justify-center px-6 py-8 md:py-10 min-h-[340px] md:min-h-[440px]">
        <div className="scan-gesture" aria-hidden="true">
          <div className="scan-gesture-card">
            <span className="scan-gesture-card-photo" />
            <span className="scan-gesture-card-lines" />
            <span className="scan-gesture-card-label">DNI</span>
            <span className="scan-gesture-card-barcode" />
          </div>
          <div className="scan-gesture-reader">
            <span className="scan-gesture-beam" />
            <span className="scan-gesture-ok" />
          </div>
        </div>

        <div className="text-center max-w-[600px] mt-4 md:mt-6">
          <h2 className="hero-text-title text-3xl md:text-5xl font-black leading-tight tracking-tight mb-3 md:mb-4">
            Bienvenido a <br className="hidden md:inline" />
            {brandName}
          </h2>
          <p className="hero-text-body text-lg md:text-2xl font-bold">
            Acercá tu DNI al lector para comenzar
          </p>
        </div>
      </div>
    </div>
  );
});

type VipActionFlags = {
  isVipEnabled: boolean;
  canOpenVipClub: boolean;
  isVipIdle: boolean;
  isVipMember: boolean;
  isVipNonMember: boolean;
};

type VipDebugState = "ready" | "disabled" | "hidden" | null;

/**
 * A null balance means "no balance on file", i.e. not a member. Reading it
 * the other way (`vipBalance?.isMember !== false`) made a null resolve to
 * *member*, so a non-member was told to check a balance they do not have
 * while the hero card above simultaneously said "Hacete socio". Both
 * surfaces now derive from this one flag and cannot disagree.
 */
function deriveVipActionFlags(
  vipState: "hidden" | "disabled" | "ready",
  debugVipState: VipDebugState,
  debugIsMember: boolean | null,
  vipBalance?: VipBalanceData | null,
): VipActionFlags {
  const effectiveVipState = debugVipState ?? vipState;
  const effectiveIsMember =
    debugIsMember ?? (vipBalance != null && vipBalance.isMember !== false);

  return {
    isVipEnabled: effectiveVipState !== "hidden",
    canOpenVipClub: effectiveVipState === "ready",
    // idle: sin DNI escaneado
    isVipIdle: effectiveVipState === "disabled",
    // socio: DNI escaneado + isMember
    isVipMember: effectiveVipState === "ready" && effectiveIsMember,
    // no socio: DNI escaneado + !isMember → invitación con glow de branding
    isVipNonMember: effectiveVipState === "ready" && !effectiveIsMember,
  };
}

type FidelityIconTheme = {
  bg: string;
  shadow: string;
};

function getFidelityIconTheme(
  domainName: string,
  brandVariant: string,
): FidelityIconTheme {
  if (domainName === "oasiszarate") {
    return {
      bg: "linear-gradient(180deg,#8D1F2A 0%,#6A131B 55%,#460B11 100%)",
      shadow: "0_8px_18px_rgba(106,19,27,0.35)",
    };
  }
  if (brandVariant === "nca") {
    return {
      bg: "var(--brand-gradient-cta)",
      shadow: "0_8px_18px_rgb(var(--brand-red-rgb)/0.35)",
    };
  }
  return {
    bg: "linear-gradient(180deg,#B3222C 0%,#8E1620 55%,#5E0D14 100%)",
    shadow: "0_8px_18px_rgba(94,13,20,0.35)",
  };
}

type VipCopy = { title: string; subtitle: string };

type VipActionButtonProps = {
  vipCopy: VipCopy;
  vipStateClass: string;
  isVipIdle: boolean;
  isVipLoading: boolean;
  isVipNonMember: boolean;
  isCoolingDown: boolean;
  onPress: () => void;
};

function VipActionButton({
  vipCopy,
  vipStateClass,
  isVipIdle,
  isVipLoading,
  isVipNonMember,
  isCoolingDown,
  onPress,
}: VipActionButtonProps) {
  return (
    <button
      type="button"
      onClick={onPress}
      disabled={isVipLoading}
      aria-disabled={isVipIdle || isVipLoading}
      data-cooldown={isCoolingDown ? "true" : undefined}
      aria-busy={isVipLoading}
      className={`home-action-btn home-action-btn--vip group relative w-full rounded-[2rem] text-left px-5 py-6 md:px-7 md:py-8 xl:px-6 xl:py-7 transition-all duration-300 ${isVipNonMember ? "home-action-vip--join" : ""} ${vipStateClass}`}
    >
      <div className="flex items-center justify-between gap-4 w-full">
        <div className="flex items-center gap-4 md:gap-5 min-w-0">
          <div className="home-action-vip-icon flex-shrink-0 w-14 h-14 md:w-16 md:h-16 rounded-2xl flex items-center justify-center overflow-hidden">
            {/* Decorative: the visible label already reads "CLUB VIP", so
                alt="VIP" made every screen-reader announcement start
                "VIP CLUB VIP …". */}
            <img src="/assets/images/cvip.png" alt="" className="w-full h-full p-1.5 md:p-2 object-contain" />
          </div>
          <div className="min-w-0 flex flex-col gap-0.5">
            <span className="text-lg md:text-2xl xl:text-xl font-black !text-white tracking-tight leading-none uppercase">
              {vipCopy.title}
            </span>
            {/* white/85 on the #15151a gradient stop ≈ 10.4:1. */}
            <span className="text-sm md:text-lg xl:text-base text-white/85 font-semibold leading-tight">
              {vipCopy.subtitle}
            </span>
          </div>
        </div>
        {isVipIdle ? (
          <FaLock
            aria-hidden="true"
            className="flex-shrink-0 text-xl md:text-2xl text-white/50"
          />
        ) : isVipLoading ? (
          <FaCircleNotch aria-hidden="true" className="kiosk-radiant-spinner flex-shrink-0 text-xl md:text-2xl" />
        ) : (
          <FaChevronRight
            aria-hidden="true"
            className={`home-action-arrow flex-shrink-0 text-xl md:text-2xl transition-colors ${
              isVipNonMember
                ? "text-white group-hover:brightness-110"
                : "text-white/60 group-hover:text-white"
            }`}
          />
        )}
      </div>
    </button>
  );
}

type PromoV2ActionButtonProps = {
  canStartEnrollment: boolean;
  raffleStateClass: string;
  isCoolingDown: boolean;
  onPress: () => void;
};

function PromoV2ActionButton({
  canStartEnrollment,
  raffleStateClass,
  isCoolingDown,
  onPress,
}: PromoV2ActionButtonProps) {
  return (
    <RaffleActionButton
      canStartEnrollment={canStartEnrollment}
      isStartLoading={isCoolingDown}
      raffleStateClass={raffleStateClass}
      raffleSubtitle={
        canStartEnrollment
          ? "Sumate a los sorteos o promociones vigentes"
          : "Escaneá tu DNI para ver los sorteos o promociones"
      }
      isCoolingDown={isCoolingDown}
      title="SORTEOS Y PROMOCIONES"
      onPress={onPress}
    />
  );
}

type RaffleActionButtonProps = {
  canStartEnrollment: boolean;
  isStartLoading: boolean;
  raffleStateClass: string;
  raffleSubtitle: string;
  title?: string;
  isCoolingDown: boolean;
  onPress: () => void;
};

type CampaignsActionButtonProps = {
  canStartEnrollment: boolean;
  campaignsStateClass: string;
  isCoolingDown: boolean;
  onPress: () => void;
};

export function CampaignsActionButton({
  canStartEnrollment,
  campaignsStateClass,
  isCoolingDown,
  onPress,
}: CampaignsActionButtonProps) {
  const subtitle = canStartEnrollment
    ? "Ver para tu DNI"
    : "Escaneá tu DNI y aceptá términos";

  return (
    <button
      type="button"
      onClick={onPress}
      disabled={!canStartEnrollment || isCoolingDown}
      aria-busy={isCoolingDown}
      data-cooldown={isCoolingDown ? "true" : undefined}
      className={`home-action-btn home-action-btn--campaigns group relative w-full rounded-[2rem] text-left px-5 py-5 md:px-7 md:py-6 xl:px-6 xl:py-6 transition-all duration-300 ${campaignsStateClass}`}
    >
      <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-[2rem] opacity-25">
        <span className="absolute inset-0 -translate-x-full animate-shimmer-sheen bg-gradient-to-r from-transparent via-white/[0.07] to-transparent" />
      </span>

      <div className="relative flex items-center justify-between gap-4 w-full">
        <div className="flex items-center gap-4 md:gap-5 min-w-0">
          <div className="home-action-campaigns-icon flex-shrink-0 w-12 h-12 md:w-14 md:h-14 rounded-2xl flex items-center justify-center">
            <FaListCheck className="text-xl md:text-2xl text-[#f0c97a]" aria-hidden />
          </div>
          <div className="min-w-0 flex flex-col gap-0.5">
            <span className="text-base md:text-xl xl:text-lg font-black !text-white tracking-tight leading-none">
              CAMPAÑAS
            </span>
            <span className="text-sm md:text-base xl:text-sm text-white/90 font-semibold leading-tight">
              {subtitle}
            </span>
          </div>
        </div>
        {isCoolingDown ? (
          <FaCircleNotch aria-hidden="true" className="kiosk-radiant-spinner flex-shrink-0 text-xl md:text-2xl" />
        ) : !canStartEnrollment ? (
          <FaLock
            aria-hidden="true"
            className="flex-shrink-0 text-xl md:text-2xl text-white/50"
          />
        ) : (
          <FaChevronRight className="home-action-arrow flex-shrink-0 text-xl md:text-2xl" />
        )}
      </div>
    </button>
  );
}

function RaffleActionButton({
  canStartEnrollment,
  isStartLoading,
  raffleStateClass,
  raffleSubtitle,
  title = "SORTEOS Y PROMOCIONES",
  isCoolingDown,
  onPress,
}: RaffleActionButtonProps) {
  return (
    <button
      type="button"
      onClick={onPress}
      disabled={isStartLoading}
      aria-disabled={!canStartEnrollment || isStartLoading}
      data-cooldown={isCoolingDown ? "true" : undefined}
      aria-busy={isStartLoading}
      className={`home-action-btn home-action-btn--promo group relative w-full rounded-[2rem] text-left px-5 py-6 md:px-7 md:py-8 xl:px-6 xl:py-7 transition-all duration-300 shadow-[0_14px_34px_rgba(0,0,0,0.32)] hover:shadow-[0_18px_44px_rgba(0,0,0,0.4)] hover:-translate-y-0.5 ${canStartEnrollment ? "bg-[radial-gradient(circle_at_30%_50%,#6b5422_0%,#4a3b18_18%,#2d2410_38%,#1a1a1a_72%)] bg-[length:220%_220%] animate-gradient-shift" : ""} ${raffleStateClass}`}
    >
      <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-[2rem] opacity-30">
        <span className="absolute inset-0 -translate-x-full animate-shimmer-sheen bg-gradient-to-r from-transparent via-white/[0.08] to-transparent" />
      </span>

      <div className="relative flex items-center justify-between gap-4 w-full">
        <div className="flex items-center gap-4 md:gap-5 min-w-0">
          <div className="flex-shrink-0 w-14 h-14 md:w-16 md:h-16 rounded-2xl bg-[#fbbf24]/15 flex items-center justify-center shadow-[0_8px_20px_rgba(0,0,0,0.3)]">
            <FaGift className="text-2xl md:text-3xl text-[#fbbf24]" />
          </div>
          <div className="min-w-0 flex flex-col gap-0.5">
            <span className="text-lg md:text-2xl xl:text-xl font-black !text-white tracking-tight leading-none">
              {title}
            </span>
            <span className="text-sm md:text-lg xl:text-base text-white/90 font-semibold leading-tight">
              {raffleSubtitle}
            </span>
          </div>
        </div>
        {isStartLoading ? (
          <FaCircleNotch className="kiosk-radiant-spinner flex-shrink-0 text-xl md:text-2xl" />
        ) : !canStartEnrollment ? (
          <FaLock
            aria-hidden="true"
            className="flex-shrink-0 text-xl md:text-2xl text-white/50"
          />
        ) : (
          <FaChevronRight className="home-action-arrow flex-shrink-0 text-xl md:text-2xl" />
        )}
      </div>
    </button>
  );
}

type FidelityPromoCardProps = {
  iconTheme: FidelityIconTheme;
  onPress: () => void;
};

function FidelityPromoCard({ iconTheme, onPress }: FidelityPromoCardProps) {
  if (!FEATURE_FLAGS.invitePromoCard) return null;

  return (
    <button
      type="button"
      onClick={onPress}
      className="home-action-btn home-action-btn--invite kiosk-pressable group relative w-full min-h-[10.5rem] md:min-h-[12rem] xl:min-h-[10.75rem] overflow-hidden rounded-[2rem] px-5 py-5 md:px-7 md:py-6 xl:px-6 xl:py-5 text-left transition-[transform,box-shadow] duration-300"
    >
      <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(118deg,#d8bb72_0%,#f6ebbf_24%,#edd98d_48%,#e2c36f_72%,#fbf2cf_100%)]" />
      <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-[2rem] opacity-100">
        <span className="absolute inset-y-0 left-0 w-[42%] -translate-x-full animate-[shimmer-sheen_5.2s_ease-out_infinite] opacity-80">
          <span className="block h-full w-full bg-[linear-gradient(90deg,rgba(255,255,255,0)_0%,rgba(255,248,223,0.06)_24%,rgba(255,255,255,0.28)_44%,rgba(255,255,255,0.18)_58%,rgba(255,248,223,0.04)_76%,rgba(255,255,255,0)_100%)] [transform:skewX(-18deg)]" />
        </span>
      </span>

      <div className="kiosk-pressable__content relative flex w-full items-center gap-4 md:gap-5">
        {/* Sobre dorado */}
        <span
          className="flex h-14 w-14 md:h-16 md:w-16 flex-shrink-0 items-center justify-center rounded-2xl"
          style={{
            background: iconTheme.bg,
            boxShadow: iconTheme.shadow.replaceAll("_", " "),
          }}
        >
          <img
            src="/assets/promo-sobre-dorado/sobre-dorado-hero.svg"
            alt=""
            aria-hidden="true"
            className="h-8 w-11 md:h-9 md:w-[3.25rem] drop-shadow-[0_2px_5px_rgba(94,31,20,0.3)]"
          />
        </span>

        {/* Copy */}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="mb-1 text-[0.68rem] font-black uppercase tracking-[0.32em] text-[#5e0d14] md:text-xs">
            Promoción por invitación
          </span>
          <span className="text-lg font-black uppercase leading-tight tracking-tight md:text-2xl xl:text-xl">
            <span className="text-[#1e0305] [text-shadow:0_1px_0_rgba(255,255,255,0.45)]">Tu fidelidad </span>
            <span className="text-[#5e0d14] [text-shadow:0_1px_0_rgba(255,255,255,0.35)]">tiene premio</span>
          </span>
          <span className="mt-1 max-w-[23rem] text-xs font-semibold leading-snug text-[#2a0508]/88 md:text-sm xl:text-xs">
            Con una invitación personal, elegí tu Sobre Dorado.
          </span>
        </span>

        {/* CTA compacto */}
        <span className="ml-1 flex flex-shrink-0 items-center">
          <span className="relative inline-flex items-center gap-2 overflow-hidden rounded-full bg-[linear-gradient(180deg,#f4ddb2_0%,#e6bf77_100%)] px-4 py-2.5 text-sm font-black uppercase tracking-wide text-[#3a0a10] shadow-[0_8px_18px_rgba(0,0,0,0.35)] transition-transform duration-300 group-hover:scale-[1.04] md:px-5 md:py-3 md:text-base xl:text-sm">
            <span className="relative z-10">Elegir mi Sobre Dorado</span>
            <FaChevronRight className="relative z-10 text-xs md:text-sm" />
          </span>
        </span>
      </div>
    </button>
  );
}

type HomeActionGroupProps = {
  onStart: () => void;
  onOpenTerms: () => void;
  onOpenFidelityPromo: () => void;
  onOpenCampaignsAvailability: () => void;
  onOpenCampaignsV2: () => void;
  onOpenVipClub: () => void;
  onScanRequired?: () => void;
  isDniOk: boolean;
  enrollmentReady: boolean;
  vipState: "hidden" | "disabled" | "ready";
  isVipLoading?: boolean;
  theme: ThemeMode;
  vipBalance?: VipBalanceData | null;
};

export const HomeActionGroup = React.memo(function HomeActionGroup({
  onStart,
  onOpenTerms,
  onOpenFidelityPromo,
  onOpenCampaignsAvailability,
  onOpenCampaignsV2,
  onOpenVipClub,
  onScanRequired,
  isDniOk,
  enrollmentReady,
  vipState,
  isVipLoading: isVipLoadingProp,
  theme,
  vipBalance,
}: HomeActionGroupProps) {
  void theme;
  void onStart;
  void onOpenCampaignsAvailability;
  const canStartEnrollment = enrollmentReady;

  // Preview override for mocking the three states during design work.
  // Dev-only: import.meta.env.DEV keeps this out of production bundles, so
  // the chords below cannot be used to lie to a real customer about their
  // own membership. Chords: Q+1 idle · W+2 member · E+3 non-member · R+4 hidden · Esc reset.
  const [debugVipState, setDebugVipState] = React.useState<"ready" | "disabled" | "hidden" | null>(null);
  const [debugIsMember, setDebugIsMember] = React.useState<boolean | null>(null);
  const {
    isVipEnabled,
    canOpenVipClub,
    isVipIdle,
    isVipMember,
    isVipNonMember,
  } = deriveVipActionFlags(vipState, debugVipState, debugIsMember, vipBalance);

  const startTap = useTapCooldown(1000);
  const vipTap = useTapCooldown(1000);
  const navigationTap = useTapCooldown(1000);
  const isVipLoading = isVipLoadingProp || vipTap.isCoolingDown;
  const { domainName, brandVariant } = getDomainInfo();

  const vipCopy = getVipActionCopy({
    isIdle: isVipIdle,
    isMember: isVipMember,
    isLoading: Boolean(isVipLoading),
  });
  const vipStateClass = getHomeActionStateClass(isVipIdle);
  const raffleStateClass = getHomeActionStateClass(!canStartEnrollment);

  const fidelityIconTheme = getFidelityIconTheme(domainName, brandVariant);

  React.useEffect(() => {
    if (!import.meta.env.DEV) return;

    const pressed = new Set<string>();
    const handleKeyDown = (e: KeyboardEvent) => {
      pressed.add(e.key.toLowerCase());
      // q+1 = idle (sin DNI)
      if (pressed.has("q") && pressed.has("1")) {
        setDebugVipState("disabled");
        setDebugIsMember(null);
      }
      // w+2 = cliente socio
      if (pressed.has("w") && pressed.has("2")) {
        setDebugVipState("ready");
        setDebugIsMember(true);
      }
      // e+3 = cliente no socio
      if (pressed.has("e") && pressed.has("3")) {
        setDebugVipState("ready");
        setDebugIsMember(false);
      }
      // r+4 = oculto
      if (pressed.has("r") && pressed.has("4")) setDebugVipState("hidden");
      // Escape = reset
      if (e.key === "Escape") {
        setDebugVipState(null);
        setDebugIsMember(null);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      pressed.delete(e.key.toLowerCase());
    };
    // A stuck key must not be able to pair with a later digit to fire a
    // chord, so drop the buffer whenever the window loses focus.
    const handleBlur = () => pressed.clear();

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, []);

  React.useEffect(() => {
    if (debugVipState) {
      console.info(
        `[vip-preview] state=${debugVipState} isMember=${debugIsMember}`,
      );
    }
  }, [debugVipState, debugIsMember]);

  const handleStartPressV2 = () => {
    if (isVipLoading) return;
    if (!canStartEnrollment) {
      onScanRequired?.();
      return;
    }
    navigationTap.runWithCooldown(() => {
      startTap.runWithCooldown(onOpenCampaignsV2);
    });
  };

  const handleVipPress = () => {
    if (isVipIdle) {
      onScanRequired?.();
      return;
    }
    if (!canOpenVipClub || isVipLoading) return;
    navigationTap.runWithCooldown(() => {
      vipTap.runWithCooldown(() => {
        void onOpenVipClub();
      });
    });
  };

  const handleFidelityPromoPress = () => {
    if (isVipLoading) return;
    if (!isDniOk) {
      onScanRequired?.();
      return;
    }
    navigationTap.runWithCooldown(onOpenFidelityPromo);
  };

  return (
    <div className="home-action-group mt-auto md:mt-5 xl:mt-2 shrink-0 transition-opacity duration-500 flex flex-col gap-4 md:gap-6">
      {/* VIP Club — header fijo "CLUB VIP", subtexto según estado */}
      {isVipEnabled && (
        <VipActionButton
          vipCopy={vipCopy}
          vipStateClass={vipStateClass}
          isVipIdle={isVipIdle}
          isVipLoading={isVipLoading}
          isVipNonMember={isVipNonMember}
          isCoolingDown={vipTap.isCoolingDown}
          onPress={handleVipPress}
        />
      )}

      <PromoV2ActionButton
        canStartEnrollment={canStartEnrollment}
        raffleStateClass={raffleStateClass}
        isCoolingDown={startTap.isCoolingDown}
        onPress={handleStartPressV2}
      />

      <FidelityPromoCard
        iconTheme={fidelityIconTheme}
        onPress={handleFidelityPromoPress}
      />

      {isDniOk && (
        <p className="home-terms-copy px-2 text-center">
          <span>Al participar, aceptás los </span>
          <button
            type="button"
            onClick={onOpenTerms}
            className="home-terms-link inline font-semibold underline underline-offset-4 decoration-2"
          >
            términos y condiciones
          </button>
        </p>
      )}
    </div>
  );
});

export const HomeScanAnimations = React.memo(function HomeScanAnimations() {
  return (
    <style>{`
      /* ===== Scan gesture (replica mockup "TOTEM PILAR- CAMBIOS.html") ===== */
      .scan-gesture {
        position: relative;
        width: 180px;
        height: 118px;
        margin: 0 auto 24px;
        flex-shrink: 0;
      }

      .scan-gesture-reader {
        position: absolute;
        bottom: 0;
        left: 50%;
        transform: translateX(-50%);
        width: 180px;
        height: 52px;
        background: rgba(255, 255, 255, 0.14);
        border: 2px solid rgba(255, 255, 255, 0.35);
        border-radius: 14px;
      }
      .scan-gesture-reader::before {
        content: '';
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        width: 70%;
        height: 4px;
        border-radius: 4px;
        background: rgba(255, 255, 255, 0.3);
      }

      .scan-gesture-beam {
        position: absolute;
        left: 8%;
        top: 50%;
        transform: translateY(-50%);
        width: 84%;
        height: 4px;
        border-radius: 4px;
        background: linear-gradient(90deg, transparent, #F3D9A8, transparent);
        animation: beam-sweep 1.8s ease-in-out infinite;
      }

      .scan-gesture-ok {
        position: absolute;
        right: 14px;
        top: 50%;
        transform: translateY(-50%);
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: #8FE3B0;
        box-shadow: 0 0 10px rgba(143, 227, 176, 0.9);
        animation: dot-flash 1.8s ease-in-out infinite;
      }

      .scan-gesture-card {
        --scan-travel: 44px;
        position: absolute;
        left: 50%;
        top: 0;
        z-index: 10;
        width: 88px;
        height: 56px;
        background: linear-gradient(150deg, #ffffff, #E9DCC8);
        border-radius: 8px;
        box-shadow: 0 12px 20px -8px rgba(0, 0, 0, 0.45);
        transform: translateX(-50%) translateY(0);
        animation: card-approach 1.8s ease-in-out infinite;
      }
      .scan-gesture-card-photo {
        position: absolute;
        left: 7px;
        top: 9px;
        width: 18px;
        height: 21px;
        border-radius: 3px;
        background: rgb(var(--brand-red-rgb) / 0.55);
      }
      .scan-gesture-card-lines {
        position: absolute;
        left: 31px;
        top: 10px;
        width: 45px;
        height: 4px;
        border-radius: 3px;
        background: rgb(var(--brand-red-rgb) / 0.4);
        box-shadow: 0 7px 0 rgb(var(--brand-red-rgb) / 0.3), 0 14px 0 rgb(var(--brand-red-rgb) / 0.22);
      }
      .scan-gesture-card-label {
        position: absolute;
        left: 7px;
        bottom: 4px;
        font-size: 8px;
        font-weight: 800;
        letter-spacing: 0.05em;
        color: rgb(var(--brand-red-rgb) / 0.6);
      }
      .scan-gesture-card-barcode {
        position: absolute;
        right: 7px;
        bottom: 5px;
        width: 24px;
        height: 10px;
        background: repeating-linear-gradient(90deg, rgba(30, 20, 15, 0.55) 0 2px, transparent 2px 4px);
      }

      .scan-success-card {
        width: 88px;
        height: 56px;
      }

      @keyframes card-approach {
        0%   { transform: translateX(-50%) translateY(0); }
        45%  { transform: translateX(-50%) translateY(var(--scan-travel)); }
        60%  { transform: translateX(-50%) translateY(var(--scan-travel)); }
        100% { transform: translateX(-50%) translateY(0); }
      }
      @keyframes beam-sweep {
        0%, 100% { opacity: 0.2; }
        50%      { opacity: 1; }
      }
      @keyframes dot-flash {
        0%, 40%  { opacity: 0.25; }
        55%, 70% { opacity: 1; }
        100%     { opacity: 0.25; }
      }

      @keyframes prompt-bob {
        0%, 100% { transform: translateY(0); }
        50%      { transform: translateY(-6px); }
      }
      .animate-prompt-bob {
        animation: prompt-bob 2.4s ease-in-out infinite;
      }

      /* ===== Escala tótem vertical 1080x1920 (md+) ===== */
      @media (min-width: 768px) {
        .scan-gesture {
          width: 280px;
          height: 182px;
          margin-bottom: 32px;
        }
        .scan-gesture-reader {
          width: 280px;
          height: 80px;
          border-width: 3px;
          border-radius: 20px;
        }
        .scan-gesture-reader::before {
          height: 7px;
          border-radius: 7px;
        }
        .scan-gesture-beam {
          height: 7px;
          border-radius: 7px;
        }
        .scan-gesture-ok {
          right: 22px;
          width: 16px;
          height: 16px;
        }
        .scan-gesture-card {
          --scan-travel: 70px;
          width: 135px;
          height: 86px;
          border-radius: 12px;
          box-shadow: 0 18px 30px -10px rgba(0, 0, 0, 0.45);
        }
        .scan-gesture-card-photo {
          left: 11px;
          top: 14px;
          width: 28px;
          height: 33px;
          border-radius: 5px;
        }
        .scan-gesture-card-lines {
          left: 48px;
          top: 16px;
          width: 70px;
          height: 6px;
          border-radius: 5px;
          box-shadow: 0 11px 0 rgb(var(--brand-red-rgb) / 0.3), 0 22px 0 rgb(var(--brand-red-rgb) / 0.22);
        }
        .scan-gesture-card-label {
          left: 11px;
          bottom: 7px;
          font-size: 13px;
        }
        .scan-gesture-card-barcode {
          right: 11px;
          bottom: 8px;
          width: 37px;
          height: 16px;
          background: repeating-linear-gradient(90deg, rgba(30, 20, 15, 0.55) 0 3px, transparent 3px 6px);
        }
        .scan-success-card {
          width: 135px;
          height: 86px;
          border-radius: 12px;
        }
      }
    `}</style>
  );
});

