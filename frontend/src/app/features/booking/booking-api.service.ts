import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/app-config';
import type {
  AvailabilityResponse,
  MonthlyOccupancyCalendarResponse,
} from '../availability/availability-api.service';
import type {
  CancelReservationResult,
  CreateReservationPayload,
  PriceQuote,
  Reservation,
  ReservationStatus,
  RoomSummary,
} from './booking.models';

/** Consultas de disponibilidad y reservas con la URL del backend de la configuración. */
@Injectable({ providedIn: 'root' })
export class BookingApiService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(APP_CONFIG).apiUrl;
  private readonly availabilityBase = `${this.apiUrl}/api/availability`;
  private readonly reservationsBase = `${this.apiUrl}/api/reservations`;

  monthlyCalendar(
    year: number,
    month: number,
  ): Observable<MonthlyOccupancyCalendarResponse> {
    const params = new HttpParams().set('year', year).set('month', month);
    return this.http.get<MonthlyOccupancyCalendarResponse>(
      `${this.availabilityBase}/calendar`,
      { params },
    );
  }

  availableRooms(query: {
    checkIn: string;
    checkOut: string;
    guests: number;
    roomTypeId: string;
  }): Observable<AvailabilityResponse> {
    const params = new HttpParams()
      .set('checkIn', query.checkIn)
      .set('checkOut', query.checkOut)
      .set('guests', query.guests)
      .set('roomTypeId', query.roomTypeId);
    return this.http.get<AvailabilityResponse>(this.availabilityBase, { params });
  }

  quote(roomId: string, checkIn: string, checkOut: string): Observable<PriceQuote> {
    const params = new HttpParams()
      .set('roomId', roomId)
      .set('checkIn', checkIn)
      .set('checkOut', checkOut);
    return this.http.get<PriceQuote>(`${this.reservationsBase}/quote`, { params });
  }

  createReservation(payload: CreateReservationPayload): Observable<Reservation> {
    return this.http.post<Reservation>(this.reservationsBase, payload);
  }

  listReservations(filters?: {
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
    return this.http.get<Reservation[]>(this.reservationsBase, { params });
  }

  findReservationByCode(code: string): Observable<Reservation> {
    return this.http.get<Reservation>(
      `${this.reservationsBase}/code/${encodeURIComponent(code.trim())}`,
    );
  }

  cancelReservation(id: string): Observable<CancelReservationResult> {
    return this.http.post<CancelReservationResult>(
      `${this.reservationsBase}/${encodeURIComponent(id)}/cancel`,
      {},
    );
  }

  listRooms(): Observable<RoomSummary[]> {
    return this.http.get<RoomSummary[]>(`${this.apiUrl}/api/inventory/rooms`);
  }
}

/**
 * Días del mes sin ninguna habitación libre del tipo indicado (las que están
 * reservadas, ocupadas o en mantenimiento no cuentan como libres).
 */
export function fullDaysFor(
  calendar: MonthlyOccupancyCalendarResponse,
  roomTypeName: string,
): Set<string> {
  const rows = calendar.rooms.filter((r) => r.roomTypeName === roomTypeName);
  const full = new Set<string>();
  for (const summary of calendar.dailySummary) {
    const hasFree = rows.some((row) =>
      row.days.some((cell) => cell.date === summary.date && cell.status === 'AVAILABLE'),
    );
    if (!hasFree) {
      full.add(summary.date);
    }
  }
  return full;
}
