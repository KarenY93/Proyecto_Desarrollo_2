export type ReservationStatus =
  | 'PENDIENTE'
  | 'CONFIRMADA'
  | 'EN_CURSO'
  | 'FINALIZADA'
  | 'CANCELADA';

export const RESERVATION_STATUS_LABELS: Record<ReservationStatus, string> = {
  PENDIENTE: 'Pendiente',
  CONFIRMADA: 'Confirmada',
  EN_CURSO: 'En curso',
  FINALIZADA: 'Finalizada',
  CANCELADA: 'Cancelada',
};

export interface Reservation {
  id: string;
  code: string;
  roomId: string;
  guestName: string;
  guestEmail: string;
  guests: number;
  checkIn: string;
  checkOut: string;
  nights: number;
  baseRate: number;
  highSeasonSurcharge: number;
  totalAmount: number;
  status: ReservationStatus;
  cancellationFee: number;
  createdAt: string;
  cancelledAt?: string;
}

export interface CreateReservationPayload {
  roomId: string;
  guestName: string;
  guestEmail: string;
  guests: number;
  checkIn: string;
  checkOut: string;
}

export interface PriceQuote {
  roomId: string;
  roomNumber: string;
  roomTypeName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  baseRate: number;
  baseSubtotal: number;
  highSeasonNights: number;
  highSeasonSurchargeRate: number;
  highSeasonSurcharge: number;
  totalAmount: number;
}

export interface CancelReservationResult {
  reservationId: string;
  code: string;
  status: ReservationStatus;
  freeCancellation: boolean;
  hoursUntilCheckIn: number;
  cancellationFee: number;
  cancelledAt: string;
}

export interface RoomSummary {
  id: string;
  number: string;
  floor: number;
  roomTypeId: string;
}

export interface GuestBookingMemory {
  guestName: string;
  guestEmail: string;
  codes: string[];
}

const GUEST_STORAGE_PREFIX = 'hotel-bahia.guest.';

export function loadGuestMemory(username: string): GuestBookingMemory {
  try {
    const raw = localStorage.getItem(`${GUEST_STORAGE_PREFIX}${username}`);
    if (!raw) {
      return { guestName: '', guestEmail: '', codes: [] };
    }
    const parsed = JSON.parse(raw) as Partial<GuestBookingMemory>;
    return {
      guestName: typeof parsed.guestName === 'string' ? parsed.guestName : '',
      guestEmail: typeof parsed.guestEmail === 'string' ? parsed.guestEmail : '',
      codes: Array.isArray(parsed.codes)
        ? parsed.codes.filter((c): c is string => typeof c === 'string')
        : [],
    };
  } catch {
    return { guestName: '', guestEmail: '', codes: [] };
  }
}

export function saveGuestBooking(
  username: string,
  guestName: string,
  guestEmail: string,
  code: string,
): void {
  if (!username) {
    return;
  }
  const current = loadGuestMemory(username);
  const nextCodes = current.codes.includes(code)
    ? current.codes
    : [code, ...current.codes];
  try {
    localStorage.setItem(
      `${GUEST_STORAGE_PREFIX}${username}`,
      JSON.stringify({
        guestName: guestName.trim(),
        guestEmail: guestEmail.trim().toLowerCase(),
        codes: nextCodes,
      } satisfies GuestBookingMemory),
    );
  } catch {
    // Sin almacenamiento local se mantiene solo en memoria de la vista.
  }
}
