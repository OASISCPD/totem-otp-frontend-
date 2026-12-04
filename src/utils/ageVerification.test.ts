import { describe, expect, it } from "vitest";
import { verifyMinimumAge } from "./ageVerification";
import { parseDniScan } from "./dniParser";
import { classifyScanCode } from "./scanCode";

describe("verifyMinimumAge", () => {
  const today = new Date(2026, 10, 30);

  it.each([
    ["15-02-41", "11-06-26", "1941-02-15", "adult"],
    ["30-11-08", "11-06-26", "2008-11-30", "adult"],
    ["01-12-08", "11-06-26", "2008-12-01", "underage"],
    ["15-02-2012", "11-06-26", "2012-02-15", "underage"],
    ["30-02-08", "11-06-26", "", "unknown"],
    ["", "11-06-26", "", "unknown"],
    ["15-02-41", "", "", "unknown"],
  ])("verifies a complete DNI QR with birth date %s and issue date %s",
    (birth, issue, expectedDate, status) => {
      const scan = `00000000001"EJEMPLO"PERSONA UNO"12345671"B"${birth}"${issue}"eyJdemo.payload.firma'con?separadores`;
      const recognized = classifyScanCode(scan);
      expect(recognized.type).toBe("DNI");
      const parsed = parseDniScan(recognized.code);

      expect(parsed?.dni).toBe("12345671");
      expect(parsed?.birthDate).toBe(expectedDate);
      expect(verifyMinimumAge([parsed?.birthDate], today).status).toBe(status);
    },
  );

  it.each([
    ["2008-11-30", { status: "adult", age: 18 }],
    ["2008/12/01", { status: "underage", age: 17 }],
    ["30/11/08", { status: "adult", age: 18 }],
    ["01-12-2008", { status: "underage", age: 17 }],
    ["01122008", { status: "underage", age: 17 }],
    ["20081201", { status: "underage", age: 17 }],
    ["2008-12-01T00:00:00.000Z", { status: "underage", age: 17 }],
  ])("determines eligibility from %s", (birthDate, expected) => {
    expect(verifyMinimumAge([birthDate], today)).toEqual(expected);
  });

  it("falls back when the preferred dates are impossible or in the future", () => {
    expect(verifyMinimumAge(["31/02/2008", "2026-12-01", "2009-11-30"], today))
      .toEqual({ status: "underage", age: 17 });
  });

  it("uses the first valid date", () => {
    expect(verifyMinimumAge(["2008-11-30", "2009-11-30"], today))
      .toEqual({ status: "adult", age: 18 });
  });

  it("reports unknown age when every date is missing or invalid", () => {
    expect(verifyMinimumAge([undefined, "", "29/02/2007"], today))
      .toEqual({ status: "unknown" });
  });
});
