import type { MonthlyOccupancyCalendarResponse } from '../availability/availability-api.service';
import type { Reservation } from '../booking/booking.models';
import {
  buildMonthlyRevenue,
  buildOccupancySummary,
  buildStatusBreakdown,
} from './reports.models';

function makeReservation(overrides: Partial<Reservation>): Reservation {
  return {
    id: 'res-1',
    code: 'HB-001',
    roomId: 'room-101',
    guestName: 'Ana',
    guestEmail: 'ana@correo.com',
    guests: 2,
    checkIn: '2026-12-10',
    checkOut: '2026-12-12',
    nights: 2,
    baseRate: 180000,
    highSeasonSurcharge: 0,
    totalAmount: 360000,
    status: 'CONFIRMADA',
    cancellationFee: 0,
    createdAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

describe('reports.models aggregators', () => {
  it('calculates monthly revenue for active/finished stays and cancellation fees', () => {
    const reservations = [
      makeReservation({ id: '1', checkIn: '2026-01-10', totalAmount: 400000, status: 'FINALIZADA' }),
      makeReservation({ id: '2', checkIn: '2026-01-20', totalAmount: 200000, status: 'CONFIRMADA' }),
      makeReservation({ id: '3', checkIn: '2026-01-25', totalAmount: 500000, status: 'PENDIENTE' }),
      makeReservation({
        id: '4',
        checkIn: '2026-06-05',
        totalAmount: 300000,
        status: 'CANCELADA',
        cancellationFee: 100000,
      }),
      makeReservation({ id: '5', checkIn: '2025-01-10', totalAmount: 999000, status: 'FINALIZADA' }),
    ];

    const months = buildMonthlyRevenue(reservations, 2026);
    expect(months.length).toBe(12);
    expect(months[0].revenue).toBe(600000);
    expect(months[0].reservationsCount).toBe(2);
    expect(months[0].barHeight).toBe(100);
    expect(months[5].revenue).toBe(100000);
    expect(months[5].reservationsCount).toBe(0);
  });

  it('builds status breakdown across all 5 statuses', () => {
    const reservations = [
      makeReservation({ id: '1', status: 'PENDIENTE' }),
      makeReservation({ id: '2', status: 'CONFIRMADA' }),
      makeReservation({ id: '3', status: 'CONFIRMADA' }),
      makeReservation({ id: '4', status: 'FINALIZADA' }),
    ];

    const breakdown = buildStatusBreakdown(reservations);
    expect(breakdown.length).toBe(5);
    const confirmada = breakdown.find((s) => s.status === 'CONFIRMADA');
    expect(confirmada?.count).toBe(2);
    expect(confirmada?.percentage).toBe(50);
  });

  it('computes average and peak daily occupancy from calendar response', () => {
    const calendar: MonthlyOccupancyCalendarResponse = {
      year: 2026,
      month: 12,
      daysInMonth: 2,
      totalRooms: 15,
      dailySummary: [
        { date: '2026-12-01', day: 1, occupiedCount: 3, availableCount: 12, maintenanceCount: 0, occupancyRate: 20 },
        { date: '2026-12-02', day: 2, occupiedCount: 9, availableCount: 6, maintenanceCount: 0, occupancyRate: 60 },
      ],
      rooms: [],
    };

    const summary = buildOccupancySummary(calendar);
    expect(summary.averageRate).toBe(40);
    expect(summary.peakDay?.date).toBe('2026-12-02');
    expect(summary.peakDay?.occupancyRate).toBe(60);
  });
});
