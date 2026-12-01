import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it } from 'vitest';
import { HotelStoreService } from '../common/hotel-store.service.js';
import { AvailabilityService } from './availability.service.js';

describe('AvailabilityService (RF-02)', () => {
  let store: HotelStoreService;
  let service: AvailabilityService;

  beforeEach(() => {
    store = new HotelStoreService();
    service = new AvailabilityService(store);
  });

  describe('findAvailableRooms', () => {
    it('returns all operable rooms when there are no reservations', () => {
      const result = service.findAvailableRooms({
        checkIn: '2026-12-10',
        checkOut: '2026-12-12',
      });

      // 15 rooms total, 1 in EN_MANTENIMIENTO (room-105) => 14 available
      expect(result.nights).toBe(2);
      expect(result.totalAvailable).toBe(14);
      expect(result.rooms.some((r) => r.id === 'room-105')).toBe(false);
    });

    it('filters rooms by guest capacity and roomTypeId', () => {
      const byGuests = service.findAvailableRooms({
        checkIn: '2026-12-10',
        checkOut: '2026-12-13',
        guests: 5,
      });
      expect(byGuests.totalAvailable).toBe(5);
      expect(byGuests.rooms.every((r) => r.roomType.id === 'type-suite-bahia')).toBe(true);

      const byType = service.findAvailableRooms({
        checkIn: '2026-12-10',
        checkOut: '2026-12-13',
        roomTypeId: 'type-doble-superior',
      });
      expect(byType.totalAvailable).toBe(5);
      expect(byType.rooms.every((r) => r.roomType.id === 'type-doble-superior')).toBe(true);
    });

    it('excludes rooms with overlapping active reservations but allows adjacent or cancelled ones', () => {
      store.addReservation({
        id: 'res-1',
        code: 'HB-2026-0001',
        roomId: 'room-101',
        guestName: 'Ana Pérez',
        guestEmail: 'ana@example.com',
        guests: 2,
        checkIn: '2026-12-10',
        checkOut: '2026-12-15',
        nights: 5,
        baseRate: 180000,
        highSeasonSurcharge: 0,
        totalAmount: 900000,
        status: 'CONFIRMADA',
        cancellationFee: 0,
        createdAt: '2026-12-01T10:00:00.000Z',
      });

      store.addReservation({
        id: 'res-2',
        code: 'HB-2026-0002',
        roomId: 'room-102',
        guestName: 'Luis Gómez',
        guestEmail: 'luis@example.com',
        guests: 2,
        checkIn: '2026-12-10',
        checkOut: '2026-12-15',
        nights: 5,
        baseRate: 180000,
        highSeasonSurcharge: 0,
        totalAmount: 900000,
        status: 'CANCELADA',
        cancellationFee: 0,
        createdAt: '2026-12-01T10:00:00.000Z',
      });

      const overlapping = service.findAvailableRooms({
        checkIn: '2026-12-12',
        checkOut: '2026-12-14',
      });
      expect(overlapping.rooms.some((r) => r.id === 'room-101')).toBe(false);
      expect(overlapping.rooms.some((r) => r.id === 'room-102')).toBe(true);

      // Adjacent checkout/checkin on 2026-12-15 should be available
      const adjacent = service.findAvailableRooms({
        checkIn: '2026-12-15',
        checkOut: '2026-12-17',
      });
      expect(adjacent.rooms.some((r) => r.id === 'room-101')).toBe(true);
    });

    it('throws BadRequestException for invalid inputs', () => {
      expect(() =>
        service.findAvailableRooms({ checkIn: '', checkOut: '2026-12-12' }),
      ).toThrow(BadRequestException);

      expect(() =>
        service.findAvailableRooms({ checkIn: '2026-02-30', checkOut: '2026-03-02' }),
      ).toThrow(BadRequestException);

      expect(() =>
        service.findAvailableRooms({ checkIn: '2026-12-15', checkOut: '2026-12-15' }),
      ).toThrow(BadRequestException);

      expect(() =>
        service.findAvailableRooms({
          checkIn: '2026-12-10',
          checkOut: '2026-12-12',
          guests: 0,
        }),
      ).toThrow(BadRequestException);
    });
  });

  describe('getMonthlyOccupancyCalendar', () => {
    it('builds monthly calendar with RESERVED, OCCUPIED, MAINTENANCE, and AVAILABLE cells', () => {
      store.addReservation({
        id: 'res-10',
        code: 'HB-2026-0010',
        roomId: 'room-201',
        guestName: 'Carlos Ruiz',
        guestEmail: 'carlos@example.com',
        guests: 2,
        checkIn: '2026-12-05',
        checkOut: '2026-12-07',
        nights: 2,
        baseRate: 280000,
        highSeasonSurcharge: 0,
        totalAmount: 560000,
        status: 'CONFIRMADA',
        cancellationFee: 0,
        createdAt: '2026-12-01T10:00:00.000Z',
      });

      store.addReservation({
        id: 'res-11',
        code: 'HB-2026-0011',
        roomId: 'room-301',
        guestName: 'María López',
        guestEmail: 'maria@example.com',
        guests: 4,
        checkIn: '2026-12-05',
        checkOut: '2026-12-06',
        nights: 1,
        baseRate: 450000,
        highSeasonSurcharge: 0,
        totalAmount: 450000,
        status: 'EN_CURSO',
        cancellationFee: 0,
        createdAt: '2026-12-01T10:00:00.000Z',
      });

      const calendar = service.getMonthlyOccupancyCalendar(2026, 12);

      expect(calendar.year).toBe(2026);
      expect(calendar.month).toBe(12);
      expect(calendar.daysInMonth).toBe(31);
      expect(calendar.totalRooms).toBe(15);

      const room201 = calendar.rooms.find((r) => r.roomId === 'room-201');
      expect(room201?.days[4].status).toBe('RESERVED'); // Dec 5
      expect(room201?.days[5].status).toBe('RESERVED'); // Dec 6
      expect(room201?.days[6].status).toBe('AVAILABLE'); // Dec 7 (checkout day)

      const room301 = calendar.rooms.find((r) => r.roomId === 'room-301');
      expect(room301?.days[4].status).toBe('OCCUPIED'); // Dec 5
      expect(room301?.days[4].reservationCode).toBe('HB-2026-0011');

      const room105 = calendar.rooms.find((r) => r.roomId === 'room-105');
      expect(room105?.days[4].status).toBe('MAINTENANCE');

      // On Dec 5: 2 occupied/reserved, 1 maintenance, 12 available, 2/14 = 14.3%
      const dec5Summary = calendar.dailySummary[4];
      expect(dec5Summary.occupiedCount).toBe(2);
      expect(dec5Summary.maintenanceCount).toBe(1);
      expect(dec5Summary.availableCount).toBe(12);
      expect(dec5Summary.occupancyRate).toBe(14.3);
    });

    it('rejects invalid year or month', () => {
      expect(() => service.getMonthlyOccupancyCalendar(1999, 12)).toThrow(
        BadRequestException,
      );
      expect(() => service.getMonthlyOccupancyCalendar(2026, 13)).toThrow(
        BadRequestException,
      );
      expect(() => service.getMonthlyOccupancyCalendar(2026, 0)).toThrow(
        BadRequestException,
      );
    });
  });
});
