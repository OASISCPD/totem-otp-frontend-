import React, { type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppScreenContent } from "./AppScreenContent";
import { HomeScreen } from "../screens/HomeScreen";
import { RaffleSelectionScreen } from "../screens/RaffleSelectionScreen";
import { SuccessScreen } from "../screens/SuccessScreen";
import { VoucherInfoScreen } from "../screens/VoucherInfoScreen";
import { CampaignsAvailabilityScreen } from "../screens/CampaignsAvailabilityScreen";

vi.mock("../screens/HomeScreen", () => ({ HomeScreen: vi.fn(() => null) }));
vi.mock("../screens/RaffleSelectionScreen", () => ({ RaffleSelectionScreen: vi.fn(() => null) }));
vi.mock("../screens/SuccessScreen", () => ({ SuccessScreen: vi.fn(() => null) }));
vi.mock("../screens/VoucherInfoScreen", () => ({ VoucherInfoScreen: vi.fn(() => null) }));
vi.mock("../screens/CampaignsAvailabilityScreen", () => ({ CampaignsAvailabilityScreen: vi.fn(() => null) }));

type Props = ComponentProps<typeof AppScreenContent>;
function setup(currentScreen: Props["currentScreen"], extra: Partial<Props> = {}) {
  const props = {
    currentScreen, sessionFlags: { hasAcceptedTerms: true, isLingering: false, isScanned: true },
    scannedUser: { dni: "12345678", firstName: "Prueba", lastName: "Participante" },
    brandName: "Terminal", brandTicketLogoSrc: "/logo.png", selectedRaffle: null,
    createdVoucher: null, secondaryVoucher: null, voucherData: null,
    onRaffleSelect: vi.fn(), onBackToHome: vi.fn(), onShowGoodbye: vi.fn(), ...extra,
  } as Props;
  renderToStaticMarkup(React.createElement(AppScreenContent, props));
  return props;
}
beforeEach(() => vi.clearAllMocks());

describe("screen routing contracts", () => {
  it("preserves the scanned participant and flags on home", () => {
    const props = setup("HOME");
    const passed = vi.mocked(HomeScreen).mock.calls[0][0];
    expect(passed.scannedUser).toBe(props.scannedUser);
    expect(passed.flags.isScanned).toBe(true);
    expect(passed.flags.hasAcceptedTerms).toBe(true);
  });
  it("keeps raffle selection connected to its existing handler", () => {
    const props = setup("RAFFLE_SELECTION");
    const passed = vi.mocked(RaffleSelectionScreen).mock.calls[0][0];
    expect(passed.userDni).toBe("12345678");
    expect(passed.onSelect).toBe(props.onRaffleSelect);
    expect(passed.onBack).toBe(props.onBackToHome);
  });
  it.each(["SUCCESS_ENROLLMENT", "SUCCESS_CHECKIN"] as const)("preserves both vouchers and close handlers on %s", (route) => {
    const props = setup(route);
    const passed = vi.mocked(SuccessScreen).mock.calls[0][0];
    expect(passed.type).toBe(route === "SUCCESS_CHECKIN" ? "checkin" : "enrollment");
    expect(passed.voucher).toBe(props.createdVoucher);
    expect(passed.secondaryVoucher).toBe(props.secondaryVoucher);
    expect(passed.onDone).toBe(props.onBackToHome);
    expect(passed.onShowGoodbye).toBe(props.onShowGoodbye);
  });
  it("does not open voucher details without a voucher", () => {
    setup("VOUCHER_INFO");
    expect(VoucherInfoScreen).not.toHaveBeenCalled();
  });
  it("keeps v1 and v2 promotion routes distinct", () => {
    setup("CAMPAIGNS_AVAILABILITY");
    expect(vi.mocked(CampaignsAvailabilityScreen).mock.calls[0][0].apiVersion).toBeUndefined();
    setup("CAMPAIGNS_V2");
    expect(vi.mocked(CampaignsAvailabilityScreen).mock.calls[1][0].apiVersion).toBe("v2");
  });
});
