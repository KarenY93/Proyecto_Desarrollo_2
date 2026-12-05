export type RoomOperationalStatus =
  | 'DISPONIBLE'
  | 'OCUPADA'
  | 'EN_LIMPIEZA'
  | 'EN_MANTENIMIENTO';

export type ReservationStatus =
  | 'PENDIENTE'
  | 'CONFIRMADA'
  | 'EN_CURSO'
  | 'FINALIZADA'
  | 'CANCELADA';

export const BLOCKING_RESERVATION_STATUSES: ReadonlySet<ReservationStatus> =
  new Set<ReservationStatus>(['PENDIENTE', 'CONFIRMADA', 'EN_CURSO']);

export interface RoomType {
  id: string;
  name: string;
  description: string;
  capacity: number;
  baseRate: number;
  amenities: string[];
  imageUrls?: string[];
}

export interface Room {
  id: string;
  number: string;
  floor: number;
  roomTypeId: string;
  status: RoomOperationalStatus;
}

export interface Reservation {
  id: string;
  code: string;
  roomId: string;
  guestName: string;
  guestEmail: string;
  guests: number;
  checkIn: string; // YYYY-MM-DD
  checkOut: string; // YYYY-MM-DD
  nights: number;
  baseRate: number;
  highSeasonSurcharge: number;
  totalAmount: number;
  status: ReservationStatus;
  cancellationFee: number;
  createdAt: string;
  cancelledAt?: string;
}

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function parseIsoDate(dateStr: string): Date | null {
  if (!ISO_DATE_REGEX.test(dateStr)) {
    return null;
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

export function formatIsoDate(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function calculateNights(checkIn: string, checkOut: string): number {
  const start = parseIsoDate(checkIn);
  const end = parseIsoDate(checkOut);
  if (!start || !end) {
    return 0;
  }
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((end.getTime() - start.getTime()) / msPerDay);
}

/**
 * Two half-open intervals [startA, endA) and [startB, endB) overlap iff
 * startA < endB && endA > startB.
 */
export function dateRangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): boolean {
  return startA < endB && endA > startB;
}
