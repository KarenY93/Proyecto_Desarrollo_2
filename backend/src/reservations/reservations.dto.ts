import type { ReservationStatus } from '../common/hotel.types.js';

export interface CreateReservationDto {
  roomId: string;
  guestName: string;
  guestEmail: string;
  guests: number;
  checkIn: string;
  checkOut: string;
}

export interface UpdateReservationStatusDto {
  status: ReservationStatus;
}

export interface PriceQuoteResponse {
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

export interface CancelReservationResponse {
  reservationId: string;
  code: string;
  status: ReservationStatus;
  freeCancellation: boolean;
  hoursUntilCheckIn: number;
  cancellationFee: number;
  cancelledAt: string;
}
