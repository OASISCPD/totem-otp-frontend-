import { describe, expect, it } from "vitest";
import {
  extractDniFromScan,
  isValidDni,
  parseDniScan,
  type DniData,
} from "./dniParser";

const NEW_BORBA =
  "00746377252@BORBA@FAUSTINA@16058007@C@29/01/62@28/02/26@eyJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiJ9.eyJpZF90cmFtaXRlIjoiNzQ2Mzc3MjUyIn0.t874Ou9mzepPKniHhd02CV5JO91SYbvXCcF8idmnvITB6KOAZXLHoZE9wk1ejDsk_n6MgcW0MsSdP71zLykqqr1stOtxvgE4hUzYXPFeATLYybpPkASK14JW9ppnZUNYNsVSjIHd4evQogIKag2BghAFCekrmYEpdDsnCQQrod9zxMGJDPiVVB5QWxjFiXgKYFp_1tXMG3XCKEqHKzsUwu2ysfXxabl0CV5EC51zG-S0zAaHmLCQ09JG5YuRO-V9u8g5v1Wzx14zobZ0GhGEn4-857tGipS7d1pyPHifyFoI6xbyRCm5-s_bhpqVjA7qX8PQKuhCy3TL0il6FN3WQ";

const STANDARD_MARCHETTI =
  '00740646330"MARCHETTI"CAMILA MICAELA"F"45815738"C"16-06-2004"24-09-2025"279';
const STANDARD_ZALAZAR_QUOTES =
  '00667833135"ZALAZAR"AGUSTINA"F"47748742"A"08-01-2007"28-07-2021"234';
const STANDARD_TORIBIO =
  '00227392687"TORIBIO"ARMANDO HUGO"M"14010194"A"27-11-1959"30-10-2013';
const STANDARD_ZALAZAR_AT =
  "00667833135@ZALAZAR@AGUSTINA@F@47748742@A@08/01/2007@28/07/2021@234";

const OLD_MITCOFF_CLEAN =
  '00708567110"MITCOFF"LAUTARO"M"48227330"A"08-08-2007"10-08-2023"201';
const OLD_MITCOFF_CONCAT =
  '00708567110"MITCOFF"LAUTARO"M"48227330"A"08-08-2007"10-08-2023"2017085110"TCOFLAUTO"M"2273"A"008-27"108-20"201';
const OLD_FARINA =
  '"10392135    "B"1"FARINA"ENRIQUE LUIS"ARGENTINA"12-05-1952"M"03-08-2011"00063584758"8007 "03-08-2026"45"0"ILRÑ2.01 CÑ110613.02 )No Cap.="UNIDAD #05 ]] S-NÑ 0040:2008::0005';
const OLD_RIVERO =
  '"13514979    "A"1"RIVERO"JORGE OMAR"ARGENTINA"14-05-1960"M"27-12-2011"00086934420"7059 "27-12-2026"600"0"ILRÑ2.20 CÑ110927.01 )GM-EXE\'MOVE\'HM="UNIDAD #16 ]] S-NÑ 0040:2008::0021';

function separatorVariants(raw: string): string[] {
  const withAt = raw.replaceAll('"', "@").replaceAll("\u00B2", "@").replaceAll("[", "@");
  const withQuotes = withAt.replaceAll("@", '"');
  const withBrackets = withAt.replaceAll("@", "[");
  const withSuper2 = withAt.replaceAll("@", "\u00B2");
  return [...new Set([raw, withAt, withQuotes, withBrackets, withSuper2])];
}

function expectParsed(
  raw: string,
  expected: Pick<DniData, "dni" | "lastName" | "firstName"> &
    Partial<Pick<DniData, "gender" | "birthDate">>,
) {
  const parsed = parseDniScan(raw);
  expect(parsed, `parseDniScan failed for: ${raw.slice(0, 80)}`).not.toBeNull();
  expect(parsed?.dni).toBe(expected.dni);
  expect(parsed?.lastName).toBe(expected.lastName);
  expect(parsed?.firstName).toBe(expected.firstName);
  if (expected.gender !== undefined) {
    expect(parsed?.gender).toBe(expected.gender);
  }
  if (expected.birthDate !== undefined) {
    expect(parsed?.birthDate).toBe(expected.birthDate);
  }
  expect(extractDniFromScan(raw)).toBe(expected.dni);
  expect(isValidDni(expected.dni)).toBe(true);
}

function expectParsedOnAllSeparators(
  raw: string,
  expected: Pick<DniData, "dni" | "lastName" | "firstName"> &
    Partial<Pick<DniData, "gender" | "birthDate">>,
) {
  for (const variant of separatorVariants(raw)) {
    expectParsed(variant, expected);
  }
}

describe("parseDniScan — DNIs nuevos (QR + JWT)", () => {
  const expected = {
    dni: "16058007",
    lastName: "BORBA",
    firstName: "FAUSTINA",
    gender: "",
    birthDate: "1962-01-29",
  };

  it("parsea el payload con @ y JWT", () => {
    expectParsed(NEW_BORBA, expected);
  });

  it("parsea el mismo payload si los separadores vienen como comillas o ²", () => {
    expectParsedOnAllSeparators(NEW_BORBA, expected);
  });
});

describe("parseDniScan — DNIs estándar", () => {
  it("parsea MARCHETTI con comillas", () => {
    expectParsedOnAllSeparators(STANDARD_MARCHETTI, {
      dni: "45815738",
      lastName: "MARCHETTI",
      firstName: "CAMILA MICAELA",
      gender: "F",
      birthDate: "2004-06-16",
    });
  });

  it("parsea ZALAZAR con comillas", () => {
    expectParsedOnAllSeparators(STANDARD_ZALAZAR_QUOTES, {
      dni: "47748742",
      lastName: "ZALAZAR",
      firstName: "AGUSTINA",
      gender: "F",
      birthDate: "2007-01-08",
    });
  });

  it("parsea TORIBIO sin campo extra al final", () => {
    expectParsedOnAllSeparators(STANDARD_TORIBIO, {
      dni: "14010194",
      lastName: "TORIBIO",
      firstName: "ARMANDO HUGO",
      gender: "M",
      birthDate: "1959-11-27",
    });
  });

  it("parsea ZALAZAR con @ y fechas con barra", () => {
    expectParsedOnAllSeparators(STANDARD_ZALAZAR_AT, {
      dni: "47748742",
      lastName: "ZALAZAR",
      firstName: "AGUSTINA",
      gender: "F",
      birthDate: "2007-01-08",
    });
  });
});

describe("parseDniScan — lector USB (¨ Ä ` y 2m/2b por layout de teclado)", () => {
  it("parsea cadenas del scanner con diaeresis y backtick en fechas", () => {
    expectParsed(
      "00653610409\u00A8BUR GALEANO\u00A8RODRIGO URIEL\u00A8M\u00A846114777\u00C4\u00A813`09`2004\u00A822`03`2021\u00A8202",
      {
        dni: "46114777",
        lastName: "BUR GALEANO",
        firstName: "RODRIGO URIEL",
        gender: "M",
      },
    );
    expectParsed(
      "00667833135\u00A8ZALAZAR\u00C4GUSTINA\u00A8F\u00A847748742\u00C4\u00A808`01`2007\u00A828`07`2021\u00A8234",
      {
        dni: "47748742",
        lastName: "ZALAZAR",
        firstName: "GUSTINA",
        gender: "F",
      },
    );
  });

  it("extrae DNI cuando el separador @ sale como 2 antes de M/B", () => {
    expectParsed("00699852110\"BECCI gatica2alex maximiliano2m2443014932b27-01-2023\"", {
      dni: "44301493",
      lastName: "BECCI gatica",
      firstName: "alex maximiliano",
      gender: "M",
      birthDate: "2023-01-27",
    });
    expect(extractDniFromScan(
      "00699852110\"BECCI \"alex maximiliano2m2443014932b208-07-2002227-01-20232205",
    )).toBe("44301493");
  });
});

describe("parseDniScan — lector USB (teclado ES: [ en lugar de @, ' en fechas)", () => {
  it("parsea muestras reales del scanner", () => {
    expectParsed("00738658494[LOPEZ[LUDMILA ANABELLA[F[40375562[D[06'04'1997[12'08'2025[277", {
      dni: "40375562",
      lastName: "LOPEZ",
      firstName: "LUDMILA ANABELLA",
      gender: "F",
      birthDate: "1997-04-06",
    });
    expectParsed("00667833135[ZALAZAR[AGUSTINA[F[47748742[A[08'01'2007[28'07'2021[234", {
      dni: "47748742",
      lastName: "ZALAZAR",
      firstName: "AGUSTINA",
      gender: "F",
      birthDate: "2007-01-08",
    });
    expectParsed("00102257047[LOZANO[GRACIELA NOEMI[F[11305782[A[26'01'1955[26'03'2012", {
      dni: "11305782",
      lastName: "LOZANO",
      firstName: "GRACIELA NOEMI",
      gender: "F",
      birthDate: "1955-01-26",
    });
  });
});

describe("parseDniScan — DNIs viejos", () => {
  it("parsea MITCOFF en formato moderno (listado como viejo)", () => {
    expectParsedOnAllSeparators(OLD_MITCOFF_CLEAN, {
      dni: "48227330",
      lastName: "MITCOFF",
      firstName: "LAUTARO",
      gender: "M",
      birthDate: "2007-08-08",
    });
  });

  it("sigue leyendo MITCOFF si el scan viene concatenado con basura", () => {
    expectParsed(OLD_MITCOFF_CONCAT, {
      dni: "48227330",
      lastName: "MITCOFF",
      firstName: "LAUTARO",
      gender: "M",
      birthDate: "2007-08-08",
    });
  });

  it("parsea FARINA (barcode viejo con comilla inicial y Ñ del lector)", () => {
    expectParsedOnAllSeparators(OLD_FARINA, {
      dni: "10392135",
      lastName: "FARINA",
      firstName: "ENRIQUE LUIS",
      gender: "M",
      birthDate: "1952-05-12",
    });
  });

  it("parsea RIVERO (barcode viejo con comilla inicial y Ñ del lector)", () => {
    expectParsedOnAllSeparators(OLD_RIVERO, {
      dni: "13514979",
      lastName: "RIVERO",
      firstName: "JORGE OMAR",
      gender: "M",
      birthDate: "1960-05-14",
    });
  });
});

describe("extractDniFromScan", () => {
  it("extrae el DNI de cada muestra real sin depender del parse completo", () => {
    expect(extractDniFromScan(NEW_BORBA)).toBe("16058007");
    expect(extractDniFromScan(STANDARD_MARCHETTI)).toBe("45815738");
    expect(extractDniFromScan(STANDARD_ZALAZAR_QUOTES)).toBe("47748742");
    expect(extractDniFromScan(STANDARD_TORIBIO)).toBe("14010194");
    expect(extractDniFromScan(STANDARD_ZALAZAR_AT)).toBe("47748742");
    expect(extractDniFromScan(OLD_MITCOFF_CLEAN)).toBe("48227330");
    expect(extractDniFromScan(OLD_FARINA)).toBe("10392135");
    expect(extractDniFromScan(OLD_RIVERO)).toBe("13514979");
  });

  it("no toma el número de trámite cuando hay un DNI de 7-8 dígitos", () => {
    expect(extractDniFromScan(NEW_BORBA)).not.toBe("746377252");
    expect(extractDniFromScan(STANDARD_MARCHETTI)).not.toBe("00740646330");
  });
});
