import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/app-config';
import type { MonthlyOccupancyCalendarResponse } from '../availability/availability-api.service';
import type { Reservation } from '../booking/booking.models';

/** Consultas de datos para el panel administrativo (RF-07). */
@Injectable({ providedIn: 'root' })
export class ReportsApiService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(APP_CONFIG).apiUrl;

  listReservations(): Observable<Reservation[]> {
    return this.http.get<Reservation[]>(`${this.apiUrl}/api/reservations`);
  }

  monthlyOccupancy(
    year: number,
    month: number,
  ): Observable<MonthlyOccupancyCalendarResponse> {
    const params = new HttpParams().set('year', year).set('month', month);
    return this.http.get<MonthlyOccupancyCalendarResponse>(
      `${this.apiUrl}/api/availability/calendar`,
      { params },
    );
  }
}
