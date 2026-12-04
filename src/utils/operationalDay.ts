/**
 * Día operativo de sala: 7:00 del día N hasta 6:59:59 del día N+1.
 * Ej.: si hoy es 14:00, el día operativo comenzó hoy a las 7:00.
 * Ej.: si hoy es 05:00, el día operativo comenzó ayer a las 7:00.
 *
 * Los cálculos usan la hora local del totem (se asume configurado en la zona
 * horaria de la sala, p. ej. America/Argentina/Buenos_Aires).
 */

export function getOperationalDayStart(date: Date = new Date()): Date {
  const d = new Date(date);
  const hour = d.getHours();
  if (hour < 7) {
    // Antes de las 7:00 aún pertenecemos al día operativo del día anterior.
    d.setDate(d.getDate() - 1);
  }
  d.setHours(7, 0, 0, 0);
  return d;
}

export function isSameOperationalDay(a: Date, b: Date): boolean {
  return getOperationalDayStart(a).getTime() === getOperationalDayStart(b).getTime();
}

export function getNextOperationalDayStart(date: Date = new Date()): Date {
  const start = getOperationalDayStart(date);
  const next = new Date(start);
  next.setDate(next.getDate() + 1);
  next.setHours(7, 0, 0, 0);
  return next;
}
