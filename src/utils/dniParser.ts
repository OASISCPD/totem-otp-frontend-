export interface DniData {
  dni: string;
  lastName: string;
  firstName: string;
  gender: string;
  birthDate: string;
  phone?: string;
  email?: string;
}

export function isValidDni(value: string): boolean {
  return /^\d{7,8}$/.test(value.trim());
}

function dniDigitsFromGenderBlock(digits: string): string {
  let d = digits;
  if (d.length >= 9 && d.startsWith("2")) d = d.slice(1);
  if (d.length >= 9 && d.endsWith("2")) d = d.slice(0, -1);
  if (d.length > 8) d = d.slice(0, 8);
  return d;
}

/** Corrige patrones típicos de scanner con teclado ES (2 en lugar de @ antes de M/B y entre nombres). */
function normalizeDniScanKeyboardMangles(raw: string): string {
  if (raw.includes("eyJ")) return raw;

  let s = raw;
  if (/2[mM]\d{7,}/.test(s)) {
    s = s.replace(/2([mM])(\d+)2([bBcCdD])/g, (_match, gender, digits, docType) => {
      const dni = dniDigitsFromGenderBlock(digits);
      return `@${String(gender).toUpperCase()}@${dni}@${String(docType).toUpperCase()}@`;
    });
  }
  if (/[a-záéíóúüñ]{2,}2[a-záéíóúüñ]{2,}/i.test(s)) {
    s = s.replace(/([a-záéíóúüñ .]{2,}?)2([a-záéíóúüñ])/gi, "$1@$2");
  }
  return s;
}

const DNI_SCAN_SEPARATOR_CHARS = ['"', "[", "\u00B2", "\u00A8", "\u00C4", "\u00E4"] as const;

/** Separadores del PDF417/QR del DNI según lector (@ real; variantes por layout de teclado). */
export function normalizeDniScanSeparators(raw: string): string {
  let s = normalizeDniScanKeyboardMangles(raw);
  for (const ch of DNI_SCAN_SEPARATOR_CHARS) {
    s = s.replaceAll(ch, "@");
  }
  return s;
}

function splitDniScanFields(raw: string): string[] {
  const fields = normalizeDniScanSeparators(raw)
    .split("@")
    .map((part) => part.trim().replace(/^['"`\u00A8]+|['"`\u00A8]+$/g, ""));

  // El QR nuevo conserva las posiciones aunque falte alguna fecha.
  if (fields.length === 8 && isJwtLike(fields[7])) return fields;
  return fields.filter((part) => part.length > 0);
}

function isJwtLike(value: string): boolean {
  const token = String(value || "").trim();
  if (!token) return false;
  return /^[^.]+\.[^.]+\.[^.]+$/.test(token);
}

function extractDniFromStructuredScan(raw: string): string {
  const codigo = splitDniScanFields(raw);

  if (codigo.length < 5) return "";

  // New DNI QR format: 8 fields with JWT at the end.
  // Mapping: [0]=tramite, [1]=apellido, [2]=nombres, [3]=dni, ..., [7]=jwt
  if (codigo.length === 8 && isJwtLike(codigo[7] || "")) {
    const field3 = (codigo[3] || "").trim();
    return isValidDni(field3) ? field3 : "";
  }

  // Old Argentine DNI barcode (pre-2012): [0]=DNI, [1]=doc-type (e.g. 'B'), [2]=version ('1').
  // Both [1] and [2] are single chars and [0] is numeric — must check BEFORE Case A.
  if (
    codigo[1]?.length === 1 &&
    codigo[2]?.length === 1 &&
    /^\d{5,8}$/.test((codigo[0] ?? "").trim())
  ) {
    return (codigo[0] ?? "").trim();
  }

  // Same formats handled in parseDniScan.
  if (codigo[2]?.length === 1 && isValidDni(codigo[1] || "")) return codigo[1];
  if (codigo[1]?.length === 1 && isValidDni(codigo[8] || "")) return codigo[8];
  const field4 = (codigo[4] || "").trim();
  if (isValidDni(field4)) return field4;
  // Old Argentine DNI format: letter prefix + digits (e.g. "M4998303")
  const strippedField4 = field4.replace(/^[A-Za-z]/, "");
  if (isValidDni(strippedField4)) return strippedField4;

  return "";
}

/**
 * Try to extract an Argentinian DNI (7 or 8 digits) from any raw QR string.
 * First tries the structured '@' format, then falls back to generic scan.
 */
export function extractDniFromScan(raw: string): string {
  const structuredDni = extractDniFromStructuredScan(raw);
  if (structuredDni) return structuredDni;

  // Prioritize old Argentine DNI format: a single uppercase letter immediately
  // followed by 7-8 digits (e.g. "F6173332", "M4998303"). This avoids choosing
  // the tramite number (which is pure digits and longer) over the real DNI.
  const letterPrefixMatches = [
    ...normalizeDniScanSeparators(raw).matchAll(/[a-zA-Z](\d{7,8})/g),
  ];
  for (const m of letterPrefixMatches) {
    if (isValidDni(m[1])) return m[1];
  }

  const matches = raw.match(/\d{7,8}/g) || [];
  const preferred = matches.find((m) => m.length === 8) || matches[0] || "";
  return isValidDni(preferred) ? preferred : "";
}

function expandTwoDigitYear(twoDigitYear: number): number {
  if (twoDigitYear >= 100) return twoDigitYear;
  return twoDigitYear > 50 ? 1900 + twoDigitYear : 2000 + twoDigitYear;
}

function parseQrDate(value: string, resolveYear: (year: number, monthDay: string) => number): string {
  const match = value.match(/^(\d{2})[-/'`&](\d{2})[-/'`&](\d{2}|\d{4})$/);
  if (!match) return "";

  const [, day, month, rawYear] = match;
  const monthDay = `${month}-${day}`;
  const year = rawYear.length === 2 ? resolveYear(Number(rawYear), monthDay) : Number(rawYear);
  const iso = `${String(year).padStart(4, "0")}-${monthDay}`;
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(iso) ? iso : "";
}

function normalizeQrBirthDate(birth: string, issue: string): string {
  const issueDate = parseQrDate(issue, expandTwoDigitYear);
  const birthDate = parseQrDate(birth, (year, monthDay) => {
    if (!issueDate) return NaN;
    const issueYear = Number(issueDate.slice(0, 4));
    const sameCentury = Math.floor(issueYear / 100) * 100 + year;
    const candidate = `${sameCentury}-${monthDay}`;
    return candidate > issueDate ? sameCentury - 100 : sameCentury;
  });
  return issueDate && birthDate > issueDate ? "" : birthDate;
}

function normalizeBirthDate(rawPathDate: string): string {
  const cleanDate = rawPathDate
    .replaceAll("-", "/")
    .replaceAll("'", "/")
    .replaceAll("`", "/")
    .replaceAll("&", "/")
    .trim();
  if (!cleanDate) return "";

  const shortYearMatch = cleanDate.match(/^(\d{2})\/(\d{2})\/(\d{2})$/);
  if (shortYearMatch) {
    const [, day, month, yearPart] = shortYearMatch;
    const year = expandTwoDigitYear(Number(yearPart));
    return `${year}-${month}-${day}`;
  }

  if (cleanDate.includes("/")) {
    const parts = cleanDate.split("/");
    if (parts.length === 3) {
      if (parts[2].length === 2) {
        const year = expandTwoDigitYear(Number(parts[2]));
        return `${year}-${parts[1]}-${parts[0]}`;
      }
      return parts.reverse().join("-");
    }
    return cleanDate;
  }
  if (cleanDate.length === 8) {
    const day = cleanDate.substring(0, 2);
    const month = cleanDate.substring(2, 4);
    const year = cleanDate.substring(4, 8);
    return `${year}-${month}-${day}`;
  }
  return cleanDate;
}

/**
 * Parses the raw string from an Argentine DNI PDF417 scan.
 * Logic adapted from provided snippet.
 */
export function parseDniScan(raw: string): DniData | null {
  try {
    const codigo = splitDniScanFields(raw);

    let dni = "";
    let lastName = "";
    let firstName = "";
    let gender = "";
    let rawPathDate = "";
    let qrBirthDate: string | undefined;
    let avoidAmbiguousFallback = false;

    if (codigo.length < 5) {
      const fallbackDni = extractDniFromScan(raw);
      if (!fallbackDni) return null;
      return {
        dni: fallbackDni,
        lastName: "",
        firstName: "",
        gender: "",
        birthDate: "",
      };
    }

    if (codigo.length === 8 && isJwtLike(codigo[7] || "")) {
      // New DNI QR format: fields 5 and 6 are birth and issue dates.
      dni = (codigo[3] || "").trim();
      lastName = (codigo[1] || "").trim();
      firstName = (codigo[2] || "").trim();
      gender = "";
      qrBirthDate = normalizeQrBirthDate(codigo[5], codigo[6]);
      avoidAmbiguousFallback = true;
    } else if (
      codigo[1]?.length === 1 &&
      codigo[2]?.length === 1 &&
      /^\d{5,8}$/.test((codigo[0] ?? "").trim())
    ) {
      // Old DNI barcode format: [0]=DNI, [1]=doc-type ('B'), [2]=version ('1'),
      // [3]=lastName, [4]=firstName, [5]=nationality, [6]=birthDate, [7]=gender
      dni = (codigo[0] ?? "").trim();
      lastName = (codigo[3] ?? "").trim();
      firstName = (codigo[4] ?? "").trim();
      gender = (codigo[7] ?? "").trim();
      rawPathDate = codigo[6] ?? "";
      avoidAmbiguousFallback = true;
    } else if (codigo[2].length === 1) {
      // Case A: codigo[2] is gender (length 1) - Older format or specific version
      dni = codigo[1].trim();
      lastName = codigo[4].trim();
      firstName = codigo[5].trim();
      gender = codigo[8].trim();
      rawPathDate = codigo[7];
    } else if (codigo[1].length === 1) {
      // Case B: codigo[1] is gender?
      dni = codigo[8].trim();
      lastName = codigo[5].trim();
      firstName = codigo[6].trim();
      gender = codigo[7].trim();
      rawPathDate = codigo[10];
    } else {
      // Case C: Standard modern format
      dni = codigo[4].trim();
      lastName = codigo[1].trim();
      firstName = codigo[2].trim();
      gender = codigo[3].trim();
      rawPathDate = codigo[6];
    }

    if (!isValidDni(dni)) {
      // Handle old Argentine DNI format with letter prefix (e.g. "M4998303" => "4998303")
      const strippedDni = dni.replace(/^[A-Za-z]/, "");
      if (isValidDni(strippedDni)) {
        dni = strippedDni;
      } else if (!avoidAmbiguousFallback) {
        dni = extractDniFromScan(raw);
      }
    }

    if (!dni && codigo.some((part) => part.length > 0)) {
      return {
        dni: "",
        lastName,
        firstName,
        gender,
        birthDate: qrBirthDate ?? normalizeBirthDate(rawPathDate),
      };
    }

    if (!dni) return null;

    return {
      dni,
      lastName,
      firstName,
      gender,
      birthDate: qrBirthDate ?? normalizeBirthDate(rawPathDate),
    };
  } catch (error) {
    console.error("Error parsing DNI:", error);
    return null;
  }
}

const STRUCTURED_DNI_SEP = /[[@"\u00B2\u00A8\u00C4\u00E4]|2[mM]\d{7,8}/;

/** Consola: raw del lector, separadores normalizados y resultado del parse (solo lecturas tipo DNI). */
export function logDniScanDiagnostics(raw: string, context?: string): void {
  const trimmed = raw.trim();
  if (!trimmed) return;

  const plainDni = /^\d{7,8}$/.test(trimmed);
  const segmentCount = normalizeDniScanSeparators(trimmed).split("@").length;
  const looksStructured = !plainDni && (STRUCTURED_DNI_SEP.test(trimmed) || segmentCount >= 5);
  if (!looksStructured && trimmed.length < 10) return;

  const normalized = normalizeDniScanSeparators(trimmed);
  const parsed = parseDniScan(trimmed);

  console.log("[dni-scan] diagnóstico", {
    context: context ?? "scan",
    raw: trimmed,
    rawLength: trimmed.length,
    separators: {
      at: trimmed.includes("@"),
      quote: trimmed.includes('"'),
      bracket: trimmed.includes("["),
      super2: trimmed.includes("\u00B2"),
      diaeresis: trimmed.includes("\u00A8"),
      aUmlaut: trimmed.includes("\u00C4") || trimmed.includes("\u00E4"),
      digit2Gender: /2[mM]\d{7,8}/.test(trimmed),
    },
    normalizedSeparators: normalized,
    segmentCount: normalized.split("@").length,
    parsed: parsed
      ? {
          dni: parsed.dni || null,
          lastName: parsed.lastName || null,
          firstName: parsed.firstName || null,
          gender: parsed.gender || null,
          birthDate: parsed.birthDate || null,
        }
      : null,
    extractFallback: extractDniFromScan(trimmed) || null,
  });
}
