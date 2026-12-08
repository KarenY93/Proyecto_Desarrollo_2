import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { APP_CONFIG } from '../../core/app-config';
import type { MonthlyOccupancyCalendarResponse } from '../availability/availability-api.service';
import { BookingApiService, fullDaysFor } from './booking-api.service';

const calendar = (rows: [string, Record<string, string>][]): MonthlyOccupancyCalendarResponse => {
  const dates = ['2027-01-01', '2027-01-02', '2027-01-03'];
  return {
    year: 2027, month: 1, daysInMonth: 3, totalRooms: rows.length,
    dailySummary: dates.map((date, i) => ({ date, day: i + 1, occupiedCount: 0, availableCount: 0, maintenanceCount: 0, occupancyRate: 0 })),
    rooms: rows.map(([typeName, status], i) => ({
      roomId: `r${i}`, roomNumber: `${i}`, floor: 1, roomTypeName: typeName, roomStatus: 'DISPONIBLE',
      days: dates.map((date, d) => ({ date, day: d + 1, status: (status[date] ?? 'AVAILABLE') as 'AVAILABLE' })),
    })),
  };
};

describe('fullDaysFor', () => {
  it('un día está lleno solo si ninguna habitación del tipo está libre', () => {
    const cal = calendar([
      ['Suite', { '2027-01-01': 'RESERVED', '2027-01-02': 'RESERVED' }],
      ['Suite', { '2027-01-01': 'OCCUPIED' }],
    ]);
    expect([...fullDaysFor(cal, 'Suite')]).toEqual(['2027-01-01']);
  });

  it('mantenimiento cuenta como no disponible', () => {
    const cal = calendar([['Suite', { '2027-01-03': 'MAINTENANCE' }]]);
    expect([...fullDaysFor(cal, 'Suite')]).toEqual(['2027-01-03']);
  });

  it('ignora las habitaciones de otros tipos', () => {
    const cal = calendar([
      ['Suite', {}],
      ['Estándar', { '2027-01-01': 'RESERVED', '2027-01-02': 'RESERVED', '2027-01-03': 'RESERVED' }],
    ]);
    expect(fullDaysFor(cal, 'Suite').size).toBe(0);
    expect(fullDaysFor(cal, 'Estándar').size).toBe(3);
  });

  it('un tipo sin habitaciones queda lleno todos los días', () => {
    expect(fullDaysFor(calendar([['Suite', {}]]), 'Inexistente').size).toBe(3);
  });
});

describe('BookingApiService', () => {
  it('usa la URL de la configuración y envía los parámetros', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: APP_CONFIG, useValue: { apiUrl: 'http://api.test', version: '0', commit: 'x' } },
      ],
    });
    const api = TestBed.inject(BookingApiService);
    const http = TestBed.inject(HttpTestingController);

    api.monthlyCalendar(2027, 3).subscribe();
    const cal = http.expectOne((r) => r.url === 'http://api.test/api/availability/calendar');
    expect(cal.request.params.get('year')).toBe('2027');
    expect(cal.request.params.get('month')).toBe('3');
    cal.flush({});

    api.availableRooms({ checkIn: '2027-03-01', checkOut: '2027-03-03', guests: 2, roomTypeId: 't1' }).subscribe();
    const av = http.expectOne((r) => r.url === 'http://api.test/api/availability');
    expect(av.request.params.get('roomTypeId')).toBe('t1');
    expect(av.request.params.get('guests')).toBe('2');
    av.flush({});
  });
});
