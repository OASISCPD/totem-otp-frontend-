import { readTotemSessionOverrides } from "./totemSession";

interface DomainInfo {
  domainName: string;
  domain: string;
  brandName: string;
  pageTitle: string;
  terminalId: string;
  totemId: number;
  systemLabel: string;
  brandVariant: "oasis" | "nca";
  logoSrc: string;
  ticketLogoSrc: string;
  faviconSrc: string;
}

interface DomainConfigEntry {
  domain: string;
  brandName: string;
  terminalId: string;
  totemId: number;
  systemLabel: string;
  brandVariant: "oasis" | "nca";
  logoSrc: string;
  ticketLogoSrc: string;
  faviconSrc: string;
}

const DEV_DOMAIN_OVERRIDE_KEY = "dev_domain_override";

export function isDevDomainSwitcherEnabled(): boolean {
  return (
    import.meta.env.DEV ||
    import.meta.env.VITE_ENABLE_DEV_DOMAIN_SWITCH === "true"
  );
}

const DOMAIN_CONFIG: Record<string, DomainConfigEntry> = {
  oasispilar: {
    domain: "PILAR",
    brandName: "Bingo Oasis Pilar",
    terminalId: "T-PILAR-01",
    totemId: 1,
    systemLabel: "Sistema central Pilar",
    brandVariant: "oasis",
    logoSrc: "/assets/images/pilarBanner.png",
    ticketLogoSrc: "/assets/images/pilarTicket.png",
    faviconSrc: "/assets/images/pilarIcon.png",
  },
  oasiszarate: {
    domain: "ZARATE",
    brandName: "Bingo Oasis Zarate",
    terminalId: "T-ZARATE-01",
    totemId: 1,
    systemLabel: "Sistema central Oasis",
    brandVariant: "oasis",
    logoSrc: "/assets/images/zarateBanner.png",
    ticketLogoSrc: "/assets/images/zarateTicket.png",
    faviconSrc: "/assets/images/zarateIcon.png",
  },
  nuevocasinoalberdi: {
    domain: "SALTA",
    brandName: "Nuevo Casino Alberdi",
    terminalId: "T-NCA-01",
    totemId: 1,
    systemLabel: "Sistema central NCA",
    brandVariant: "nca",
    logoSrc: "/assets/images/ncaBanner.png",
    ticketLogoSrc: "/assets/images/ncaTicket.png",
    faviconSrc: "/assets/images/ncaIcon.png",
  },
  nca: {
    domain: "SALTA",
    brandName: "Nuevo Casino Alberdi",
    terminalId: "T-NCA-01",
    totemId: 1,
    systemLabel: "Sistema central NCA",
    brandVariant: "nca",
    logoSrc: "/assets/images/ncaBanner.png",
    ticketLogoSrc: "/assets/images/ncaTicket.png",
    faviconSrc: "/assets/images/ncaIcon.png",
  },
};

// Este build se distribuye para Salta. Los demás dominios solo se activan
// cuando el hostname o el selector de desarrollo los solicita explícitamente.
const DEFAULT_DOMAIN_NAME = "nuevocasinoalberdi";

export const AVAILABLE_DOMAIN_NAMES = [
  "oasispilar",
  "oasiszarate",
  "nuevocasinoalberdi",
] as const;

export type AvailableDomainName = (typeof AVAILABLE_DOMAIN_NAMES)[number];

/** Resuelve la clave de sucursal a partir del hostname (tests y diagnóstico). */
export function resolveDomainNameFromHostname(hostname: string): string {
  const normalizedHostname = hostname.toLocaleLowerCase("es-AR");

  if (normalizedHostname.includes("bingopilar")) {
    return "oasispilar";
  }
  if (normalizedHostname.includes("newgaming")) {
    return "nca";
  }

  const exactMatch = normalizedHostname.match(
    /(?:^|\.)?(?:atc\.)?(oasispilar|oasiszarate|nuevocasinoalberdi|nca)(?:\.|$)/,
  );
  if (exactMatch?.[1]) {
    return exactMatch[1];
  }

  const containsMatch = Object.keys(DOMAIN_CONFIG).find((domainName) =>
    normalizedHostname.includes(domainName),
  );
  return containsMatch ?? DEFAULT_DOMAIN_NAME;
}

export function getDomainInfo(): DomainInfo {
  const baseConfig = getBaseDomainConfig();
  const totemOverrides = readTotemSessionOverrides();

  return {
    domainName: baseConfig.domainName,
    domain: baseConfig.config.domain,
    brandName: baseConfig.config.brandName,
    pageTitle: `Terminal de Autoservicio ${baseConfig.config.brandName}`,
    terminalId: totemOverrides.terminalId ?? baseConfig.config.terminalId,
    totemId: totemOverrides.totemId ?? baseConfig.config.totemId,
    systemLabel: baseConfig.config.systemLabel,
    brandVariant: baseConfig.config.brandVariant,
    logoSrc: baseConfig.config.logoSrc,
    ticketLogoSrc: baseConfig.config.ticketLogoSrc,
    faviconSrc: baseConfig.config.faviconSrc,
  };
}

export function getBaseDomainConfig(): {
  domainName: string;
  config: DomainConfigEntry;
} {
  const devOverride = getDevDomainOverride();
  if (devOverride) {
    const config =
      DOMAIN_CONFIG[devOverride] ??
      DOMAIN_CONFIG[DEFAULT_DOMAIN_NAME] ??
      DOMAIN_CONFIG.nuevocasinoalberdi;
    return { domainName: devOverride, config };
  }

  const hostname =
    typeof window !== "undefined" ? window.location.hostname : "";
  const domainName = resolveDomainNameFromHostname(hostname);
  const config =
    DOMAIN_CONFIG[domainName] ??
    DOMAIN_CONFIG[DEFAULT_DOMAIN_NAME] ??
    DOMAIN_CONFIG.nuevocasinoalberdi;

  return { domainName, config };
}

export function getBaseDomainTotemConfig(): {
  terminalId: string;
  totemId: number;
} {
  const { config } = getBaseDomainConfig();
  return {
    terminalId: config.terminalId,
    totemId: config.totemId,
  };
}

export function shouldShowBenefitDisclaimer(): boolean {
  const { config } = getBaseDomainConfig();
  return config.domain === "PILAR" || config.domain === "ZARATE";
}

/** Salta no consulta el padrón externo de Nosis. */
export function isNosisApiEnabledForSite(): boolean {
  return getBaseDomainConfig().config.domain !== "SALTA";
}

/** GET /api/v1/totem (ABM y match por external_id) solo en sucursal Pilar. */
export function isTotemRegistryApiEnabledForSite(): boolean {
  return getBaseDomainConfig().domainName === "oasispilar";
}

export function getDevDomainOverride(): AvailableDomainName | null {
  if (!isDevDomainSwitcherEnabled()) return null;
  if (typeof window === "undefined") return null;

  const raw = window.localStorage.getItem(DEV_DOMAIN_OVERRIDE_KEY);
  if (!raw) return null;

  return AVAILABLE_DOMAIN_NAMES.includes(raw as AvailableDomainName)
    ? (raw as AvailableDomainName)
    : null;
}

export function setDevDomainOverride(domainName: AvailableDomainName | null) {
  if (!isDevDomainSwitcherEnabled()) return;
  if (typeof window === "undefined") return;

  if (domainName === null) {
    window.localStorage.removeItem(DEV_DOMAIN_OVERRIDE_KEY);
    return;
  }

  window.localStorage.setItem(DEV_DOMAIN_OVERRIDE_KEY, domainName);
}
