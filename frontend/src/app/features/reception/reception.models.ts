import type { Reservation, ReservationStatus } from '../booking/booking.models';

export type RoomOperationalStatus =
  | 'DISPONIBLE'
  | 'OCUPADA'
  | 'EN_LIMPIEZA'
  | 'EN_MANTENIMIENTO';

export const ROOM_STATUS_LABELS: Record<RoomOperationalStatus, string> = {
  DISPONIBLE: 'Disponible',
  OCUPADA: 'Ocupada',
  EN_LIMPIEZA: 'En limpieza',
  EN_MANTENIMIENTO: 'En mantenimiento',
};

export interface ReceptionRoom {
  id: string;
  number: string;
  floor: number;
  roomTypeId: string;
  status: RoomOperationalStatus;
}

export interface MinibarConsumption {
  id: string;
  reservationId: string;
  roomId: string;
  itemId: string;
  itemName: string;
  quantity: number;
  unitPrice: number;
  total: number;
  createdAt: string;
}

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
  room: ReceptionRoom;
}

export interface CheckOutResult {
  reservation: Reservation;
  room: ReceptionRoom;
  account: AccountStatement;
}

export interface ChangeRoomResult {
  reservation: Reservation;
  previousRoom: ReceptionRoom;
  room: ReceptionRoom;
}
