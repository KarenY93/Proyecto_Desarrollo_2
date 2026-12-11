import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/app-config';

export type ReservationStatus =
  | 'PENDIENTE'
  | 'CONFIRMADA'
  | 'EN_CURSO'
  | 'FINALIZADA'
  | 'CANCELADA';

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

@Injectable({ providedIn: 'root' })
export class ReservationsApiService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${inject(APP_CONFIG).apiUrl}/api/reservations`;

  list(filters?: {
    status?: ReservationStatus | '';
    code?: string;
  }): Observable<Reservation[]> {
    let params = new HttpParams();
    if (filters?.status) {
      params = params.set('status', filters.status);
    }
    if (filters?.code) {
      params = params.set('code', filters.code);
    }
    return this.http.get<Reservation[]>(this.apiBase, { params });
  }

  getQuote(
    roomId: string,
    checkIn: string,
    checkOut: string,
  ): Observable<PriceQuote> {
    const params = new HttpParams()
      .set('roomId', roomId)
      .set('checkIn', checkIn)
      .set('checkOut', checkOut);
    return this.http.get<PriceQuote>(`${this.apiBase}/quote`, { params });
  }

  create(payload: CreateReservationPayload): Observable<Reservation> {
    return this.http.post<Reservation>(this.apiBase, payload);
  }

  updateStatus(
    id: string,
    status: ReservationStatus,
  ): Observable<Reservation> {
    return this.http.patch<Reservation>(`${this.apiBase}/${id}/status`, {
      status,
    });
  }

  cancel(id: string): Observable<CancelReservationResult> {
    return this.http.post<CancelReservationResult>(
      `${this.apiBase}/${id}/cancel`,
      {},
    );
  }
}
