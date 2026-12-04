import { describe, expect, it } from "vitest";
import { DEMO_OTP, issue, validate, MAX_ATTEMPTS, RESEND_MS } from "./model";

describe("desafíos de la demo OTP", () => {
  it("acepta 2026 en un desafío activo de cada propósito", () => {
    const phone = issue("phone", 0, MAX_ATTEMPTS, false);
    const redemption = issue("redemption", 0, MAX_ATTEMPTS, false);
    expect(phone.purpose).not.toBe(redemption.purpose);
    expect(DEMO_OTP).toBe("2026");
    expect(validate(phone, DEMO_OTP, 1)).toBe("accepted");
    expect(validate(redemption, DEMO_OTP, 1)).toBe("accepted");
    expect(validate(redemption, "0000", 1)).toBe("invalid");
  });

  it("rechaza desafíos vencidos y conserva el bloqueo tras el reenvío", () => {
    const expired = issue("phone", 0, MAX_ATTEMPTS, true);
    expect(validate(expired, DEMO_OTP, 0)).toBe("expired");
    expect(expired.resendAt).toBe(RESEND_MS);
    const resent = issue("phone", RESEND_MS, 1, false);
    expect(validate(resent, DEMO_OTP, RESEND_MS)).toBe("accepted");
    expect(validate({ ...resent, remaining: 0 }, DEMO_OTP, RESEND_MS)).toBe("blocked");
  });
});
