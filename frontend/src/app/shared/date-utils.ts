/**
 * Utilidades de fechas ISO (YYYY-MM-DD) sin zona horaria. Se evita
 * toISOString() a propósito: convierte a UTC y, en Colombia (UTC-5), da el
 * día siguiente después de las 7 p. m.
 */
export const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const pad = (n: number): string => String(n).padStart(2, '0');

export function toIso(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function todayIso(now: Date = new Date()): string {
  return toIso(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function parseIso(iso: string): { year: number; month: number; day: number } {
  const [year, month, day] = iso.split('-').map(Number);
  return { year, month, day };
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Día de la semana del primer día del mes (0 = domingo). */
export function firstWeekday(year: number, month: number): number {
  return new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
}

export function addMonths(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** Celdas de un mes: huecos (null) hasta el primer día y luego cada fecha ISO. */
export function monthGrid(year: number, month: number): (string | null)[] {
  const cells: (string | null)[] = Array<string | null>(firstWeekday(year, month)).fill(null);
  for (let d = 1; d <= daysInMonth(year, month); d++) {
    cells.push(toIso(year, month, d));
  }
  return cells;
}

const toUtc = (iso: string): number => {
  const { year, month, day } = parseIso(iso);
  return Date.UTC(year, month - 1, day);
};

export function addDaysIso(iso: string, days: number): string {
  const d = new Date(toUtc(iso) + days * 86_400_000);
  return toIso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  return Math.round((toUtc(checkOut) - toUtc(checkIn)) / 86_400_000);
}

/** Noches de una estadía: desde la entrada hasta el día anterior a la salida. */
export function eachNight(checkIn: string, checkOut: string): string[] {
  const nights: string[] = [];
  for (let d = checkIn; d < checkOut; d = addDaysIso(d, 1)) {
    nights.push(d);
  }
  return nights;
}

export function formatLongDate(iso: string): string {
  const { year, month, day } = parseIso(iso);
  return `${day} de ${MONTH_NAMES[month - 1].toLowerCase()} de ${year}`;
}
