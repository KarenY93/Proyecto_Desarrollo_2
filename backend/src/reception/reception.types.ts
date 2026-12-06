import type {
  Reservation,
  ReservationStatus,
  Room,
} from '../common/hotel.types.js';
import type { MinibarConsumption } from '../supplies/supplies.types.js';

export interface AccountStatement {
  reservationId: string;
  code: string;
  status: ReservationStatus;
  guestName: string;
  guestEmail: string;
  roomNumber: string;
  roomTypeName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  lodging: {
    baseRate: number;
    baseSubtotal: number;
    highSeasonSurcharge: number;
    total: number;
  };
  consumptions: MinibarConsumption[];
  consumptionsTotal: number;
  total: number;
  issuedAt: string;
}

export interface CheckInResult {
  reservation: Reservation;
  room: Room;
}

export interface CheckOutResult {
  reservation: Reservation;
  room: Room;
  account: AccountStatement;
}

export interface ChangeRoomResult {
  reservation: Reservation;
  previousRoom: Room;
  room: Room;
}
