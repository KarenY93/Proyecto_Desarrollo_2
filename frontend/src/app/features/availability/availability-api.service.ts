import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/app-config';

export interface RoomTypeInfo {
  id: string;
  name: string;
  description: string;
  capacity: number;
  baseRate: number;
  amenities: string[];
}

export interface AvailableRoom {
  id: string;
  number: string;
  floor: number;
  status: 'DISPONIBLE' | 'OCUPADA' | 'EN_LIMPIEZA' | 'EN_MANTENIMIENTO';
  roomType: RoomTypeInfo;
}

export interface AvailabilityResponse {
  checkIn: string;
  checkOut: string;
  nights: number;
  totalAvailable: number;
  rooms: AvailableRoom[];
}

export type CalendarCellStatus =
  | 'AVAILABLE'
  | 'RESERVED'
  | 'OCCUPIED'
  | 'MAINTENANCE';

export interface CalendarDayCell {
  date: string;
  day: number;
  status: CalendarCellStatus;
  reservationCode?: string;
  guestName?: string;
  reservationStatus?: string;
}

export interface CalendarRoomRow {
  roomId: string;
  roomNumber: string;
  floor: number;
  roomTypeName: string;
  roomStatus: string;
  days: CalendarDayCell[];
}

export interface DailyOccupancySummary {
  date: string;
  day: number;
  occupiedCount: number;
  availableCount: number;
  maintenanceCount: number;
  occupancyRate: number;
}

export interface MonthlyOccupancyCalendarResponse {
  year: number;
  month: number;
  daysInMonth: number;
  totalRooms: number;
  dailySummary: DailyOccupancySummary[];
  rooms: CalendarRoomRow[];
}

@Injectable({ providedIn: 'root' })
export class AvailabilityApiService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${inject(APP_CONFIG).apiUrl}/api`;

  searchAvailability(params: {
    checkIn: string;
    checkOut: string;
    guests?: number;
    roomTypeId?: string;
  }): Observable<AvailabilityResponse> {
    let httpParams = new HttpParams()
      .set('checkIn', params.checkIn)
      .set('checkOut', params.checkOut);

    if (params.guests) {
      httpParams = httpParams.set('guests', String(params.guests));
    }
    if (params.roomTypeId) {
      httpParams = httpParams.set('roomTypeId', params.roomTypeId);
    }

    return this.http.get<AvailabilityResponse>(`${this.apiBase}/availability`, {
      params: httpParams,
    });
  }

  getMonthlyCalendar(
    year: number,
    month: number,
  ): Observable<MonthlyOccupancyCalendarResponse> {
    const params = new HttpParams()
      .set('year', String(year))
      .set('month', String(month));

    return this.http.get<MonthlyOccupancyCalendarResponse>(
      `${this.apiBase}/availability/calendar`,
      { params },
    );
  }
}
