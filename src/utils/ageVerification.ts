const MINIMUM_AGE = 18;

type AgeVerification =
  | { status: "adult" | "underage"; age: number }
  | { status: "unknown" };

function calendarDate(year: number, month: number, day: number): Date | null {
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
    ? date
    : null;
}

function parseBirthDate(value: string): Date | null {
  const iso = value.match(/^(\d{4})([-/])(\d{2})\2(\d{2})(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?)?$/);
  if (iso) return calendarDate(Number(iso[1]), Number(iso[3]), Number(iso[4]));

  const local = value.match(/^(\d{2})([-/])(\d{2})\2(\d{2}|\d{4})$/);
  if (local) {
    const year = Number(local[4]);
    const fullYear = local[4].length === 4 ? year : year + (year > 50 ? 1900 : 2000);
    return calendarDate(fullYear, Number(local[3]), Number(local[1]));
  }

  if (/^\d{8}$/.test(value)) {
    return calendarDate(Number(value.slice(0, 4)), Number(value.slice(4, 6)), Number(value.slice(6))) ??
      calendarDate(Number(value.slice(4)), Number(value.slice(2, 4)), Number(value.slice(0, 2)));
  }

  return null;
}

export function verifyMinimumAge(
  birthDates: readonly (string | null | undefined)[],
  today = new Date(),
): AgeVerification {
  for (const value of birthDates) {
    const birthDate = parseBirthDate(value?.trim() ?? "");
    if (!birthDate) continue;

    const beforeBirthday =
      today.getMonth() < birthDate.getMonth() ||
      (today.getMonth() === birthDate.getMonth() &&
        today.getDate() < birthDate.getDate());
    const age = today.getFullYear() - birthDate.getFullYear() - Number(beforeBirthday);
    if (age < 0) continue;

    return { status: age >= MINIMUM_AGE ? "adult" : "underage", age };
  }

  return { status: "unknown" };
}
