import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/app-config';
import type {
  AvailabilityResponse,
  MonthlyOccupancyCalendarResponse,
} from '../availability/availability-api.service';

/** Consultas de disponibilidad para elegir fechas, con la URL del backend de la configuración. */
@Injectable({ providedIn: 'root' })
export class BookingApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).apiUrl}/api/availability`;

  monthlyCalendar(
    year: number,
    month: number,
  ): Observable<MonthlyOccupancyCalendarResponse> {
    const params = new HttpParams().set('year', year).set('month', month);
    return this.http.get<MonthlyOccupancyCalendarResponse>(`${this.base}/calendar`, { params });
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
    return this.http.get<AvailabilityResponse>(this.base, { params });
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
