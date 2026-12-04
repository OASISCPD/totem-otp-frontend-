import { FEATURE_FLAGS } from "../config/featureFlags";
import { getBaseDomainConfig } from "./domainInfo";

/** Club VIP (UI y flujos) solo en sucursal Pilar. Salta queda sin VIP. */
export function isVipClubEnabledForSite(): boolean {
  if (!FEATURE_FLAGS.vipClubCard) return false;
  return getBaseDomainConfig().domainName === "oasispilar";
}

/** GET /api/v1/vip/balance/:dni — mismo criterio que la UI VIP. */
export function isVipBalanceApiEnabledForSite(): boolean {
  if (!FEATURE_FLAGS.vipBalanceApi) return false;
  return getBaseDomainConfig().domainName === "oasispilar";
}
