import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/app-config';
import type { Reservation, ReservationStatus } from '../booking/booking.models';
import type { RoomTypeItem } from '../catalog/catalog.models';
import type {
  AccountStatement,
  ChangeRoomResult,
  CheckInResult,
  CheckOutResult,
  ReceptionRoom,
} from './reception.models';

/** Operaciones de recepción (RF-06) usando la URL configurada en tiempo de ejecución. */
@Injectable({ providedIn: 'root' })
export class ReceptionApiService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(APP_CONFIG).apiUrl;
  private readonly receptionBase = `${this.apiUrl}/api/reception/reservations`;
  private readonly reservationsBase = `${this.apiUrl}/api/reservations`;
  private readonly inventoryBase = `${this.apiUrl}/api/inventory`;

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

  listRooms(): Observable<ReceptionRoom[]> {
    return this.http.get<ReceptionRoom[]>(`${this.inventoryBase}/rooms`);
  }

  listRoomTypes(): Observable<RoomTypeItem[]> {
    return this.http.get<RoomTypeItem[]>(`${this.inventoryBase}/room-types`);
  }

  checkIn(reservationId: string): Observable<CheckInResult> {
    return this.http.post<CheckInResult>(
      `${this.receptionBase}/${encodeURIComponent(reservationId)}/check-in`,
      {},
    );
  }

  checkOut(reservationId: string): Observable<CheckOutResult> {
    return this.http.post<CheckOutResult>(
      `${this.receptionBase}/${encodeURIComponent(reservationId)}/check-out`,
      {},
    );
  }

  changeRoom(reservationId: string, roomId: string): Observable<ChangeRoomResult> {
    return this.http.post<ChangeRoomResult>(
      `${this.receptionBase}/${encodeURIComponent(reservationId)}/change-room`,
      { roomId },
    );
  }

  getAccount(reservationId: string): Observable<AccountStatement> {
    return this.http.get<AccountStatement>(
      `${this.receptionBase}/${encodeURIComponent(reservationId)}/account`,
    );
  }

  downloadAccountPdf(reservationId: string): Observable<Blob> {
    return this.http.get(
      `${this.receptionBase}/${encodeURIComponent(reservationId)}/account/pdf`,
      { responseType: 'blob' },
    );
  }
}
