import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getBaseDomainConfig,
  isTotemRegistryApiEnabledForSite,
  resolveDomainNameFromHostname,
} from "./domainInfo";
import { isGen2TicketPrintingEnabledForSite } from "./gen2Availability";
import {
  isVipBalanceApiEnabledForSite,
  isVipClubEnabledForSite,
} from "./vipAvailability";

function stubHostname(hostname: string) {
  vi.stubGlobal("window", {
    location: { hostname },
    localStorage: {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    },
  });
}

describe("resolveDomainNameFromHostname", () => {
  it("reconoce totems de Pilar, Zárate y Salta/NCA", () => {
    expect(resolveDomainNameFromHostname("totem.bingopilar.com.ar")).toBe(
      "oasispilar",
    );
    expect(resolveDomainNameFromHostname("totem.oasiszarate.com.ar")).toBe(
      "oasiszarate",
    );
    expect(resolveDomainNameFromHostname("totem.nuevocasinoalberdi.com.ar")).toBe(
      "nuevocasinoalberdi",
    );
    expect(resolveDomainNameFromHostname("totem.newgaming.com.ar")).toBe("nca");
  });
});

describe("capacidades por sucursal (hostname simulado)", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it("Pilar: VIP, registry /totem y Nosis (variant oasis)", () => {
    stubHostname("totem.bingopilar.com.ar");
    const { domainName, config } = getBaseDomainConfig();
    expect(domainName).toBe("oasispilar");
    expect(config.domain).toBe("PILAR");
    expect(config.brandVariant).toBe("oasis");
    expect(isVipClubEnabledForSite()).toBe(true);
    expect(isVipBalanceApiEnabledForSite()).toBe(true);
    expect(isTotemRegistryApiEnabledForSite()).toBe(true);
    expect(isGen2TicketPrintingEnabledForSite()).toBe(true);
  });

  it("Zárate: sin VIP ni /totem; Nosis sí (variant oasis)", () => {
    stubHostname("totem.oasiszarate.com.ar");
    const { domainName, config } = getBaseDomainConfig();
    expect(domainName).toBe("oasiszarate");
    expect(config.domain).toBe("ZARATE");
    expect(config.brandVariant).toBe("oasis");
    expect(isVipClubEnabledForSite()).toBe(false);
    expect(isVipBalanceApiEnabledForSite()).toBe(false);
    expect(isTotemRegistryApiEnabledForSite()).toBe(false);
    expect(isGen2TicketPrintingEnabledForSite()).toBe(true);
  });

  it("Salta/NCA: sin VIP, sin /totem, brandVariant nca (sin Nosis en cliente)", () => {
    stubHostname("totem.nuevocasinoalberdi.com.ar");
    const { domainName, config } = getBaseDomainConfig();
    expect(domainName).toBe("nuevocasinoalberdi");
    expect(config.domain).toBe("SALTA");
    expect(config.brandVariant).toBe("nca");
    expect(isVipClubEnabledForSite()).toBe(false);
    expect(isVipBalanceApiEnabledForSite()).toBe(false);
    expect(isTotemRegistryApiEnabledForSite()).toBe(false);
    expect(isGen2TicketPrintingEnabledForSite()).toBe(false);
  });
});
