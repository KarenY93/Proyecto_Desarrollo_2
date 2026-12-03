import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it } from 'vitest';
import { HotelStoreService } from '../common/hotel-store.service.js';
import { ReservationsService } from './reservations.service.js';

describe('ReservationsService (RF-03)', () => {
  let store: HotelStoreService;
  let service: ReservationsService;
  const fixedNow = new Date('2026-11-10T10:00:00.000Z');

  beforeEach(() => {
    store = new HotelStoreService();
    service = new ReservationsService(store);
  });

  describe('pricing and high-season surcharge', () => {
    it('calculates base total without surcharge in regular season (November)', () => {
      const quote = service.calculateQuote('room-101', '2026-11-15', '2026-11-18');
      expect(quote.nights).toBe(3);
      expect(quote.baseRate).toBe(180000);
      expect(quote.highSeasonNights).toBe(0);
      expect(quote.highSeasonSurcharge).toBe(0);
      expect(quote.totalAmount).toBe(540000);
    });

    it('applies 25% high-season surcharge for nights in high season (December)', () => {
      const quote = service.calculateQuote('room-201', '2026-11-30', '2026-12-03');
      // Nov 30 (regular) + Dec 1 (high) + Dec 2 (high) => 2 high-season nights
      expect(quote.nights).toBe(3);
      expect(quote.highSeasonNights).toBe(2);
      expect(quote.baseSubtotal).toBe(840000);
      expect(quote.highSeasonSurcharge).toBe(140000);
      expect(quote.totalAmount).toBe(980000);
    });
  });

  describe('create', () => {
    it('creates a reservation with unique code, PENDIENTE status, and computed total', () => {
      const created = service.create(
        {
          roomId: 'room-101',
          guestName: 'Laura Martínez',
          guestEmail: 'LAURA@example.com',
          guests: 2,
          checkIn: '2026-12-10',
          checkOut: '2026-12-12',
        },
        fixedNow,
      );

      expect(created.code).toMatch(/^HB-2026-[A-F0-9]{6}$/);
      expect(created.status).toBe('PENDIENTE');
      expect(created.guestEmail).toBe('laura@example.com');
      expect(created.nights).toBe(2);
      expect(created.highSeasonSurcharge).toBe(90000);
      expect(created.totalAmount).toBe(450000);

      expect(service.findByCode(created.code).id).toBe(created.id);
      expect(service.findAll({ status: 'PENDIENTE' })).toHaveLength(1);
      expect(service.findAll({ code: created.code })).toHaveLength(1);
    });

    it('rejects overlapping reservations for the same room', () => {
      service.create(
        {
          roomId: 'room-101',
          guestName: 'Laura Martínez',
          guestEmail: 'laura@example.com',
          guests: 2,
          checkIn: '2026-12-10',
          checkOut: '2026-12-15',
        },
        fixedNow,
      );

      expect(() =>
        service.create(
          {
            roomId: 'room-101',
            guestName: 'Pedro Salas',
            guestEmail: 'pedro@example.com',
            guests: 1,
            checkIn: '2026-12-14',
            checkOut: '2026-12-16',
          },
          fixedNow,
        ),
      ).toThrow(ConflictException);
    });

    it('rejects rooms in maintenance, capacity overflow, past dates, and invalid guest info', () => {
      // Maintenance room
      expect(() =>
        service.create(
          {
            roomId: 'room-105',
            guestName: 'Ana Ruiz',
            guestEmail: 'ana@example.com',
            guests: 1,
            checkIn: '2026-12-10',
            checkOut: '2026-12-12',
          },
          fixedNow,
        ),
      ).toThrow(ConflictException);

      // Exceeds capacity (Estándar has capacity 2)
      expect(() =>
        service.create(
          {
            roomId: 'room-101',
            guestName: 'Ana Ruiz',
            guestEmail: 'ana@example.com',
            guests: 3,
            checkIn: '2026-12-10',
            checkOut: '2026-12-12',
          },
          fixedNow,
        ),
      ).toThrow(BadRequestException);

      // Past checkIn date
      expect(() =>
        service.create(
          {
            roomId: 'room-101',
            guestName: 'Ana Ruiz',
            guestEmail: 'ana@example.com',
            guests: 1,
            checkIn: '2026-11-01',
            checkOut: '2026-11-03',
          },
          fixedNow,
        ),
      ).toThrow(BadRequestException);

      // Invalid guest name / email / guests / nonexistent room
      expect(() =>
        service.create(
          {
            roomId: 'room-101',
            guestName: 'A',
            guestEmail: 'ana@example.com',
            guests: 1,
            checkIn: '2026-12-10',
            checkOut: '2026-12-12',
          },
          fixedNow,
        ),
      ).toThrow(BadRequestException);

      expect(() =>
        service.create(
          {
            roomId: 'room-101',
            guestName: 'Ana Ruiz',
            guestEmail: 'not-an-email',
            guests: 1,
            checkIn: '2026-12-10',
            checkOut: '2026-12-12',
          },
          fixedNow,
        ),
      ).toThrow(BadRequestException);

      expect(() =>
        service.create(
          {
            roomId: 'room-999',
            guestName: 'Ana Ruiz',
            guestEmail: 'ana@example.com',
            guests: 1,
            checkIn: '2026-12-10',
            checkOut: '2026-12-12',
          },
          fixedNow,
        ),
      ).toThrow(NotFoundException);
    });
  });

  describe('status transitions and 48h cancellation policy', () => {
    it('follows valid lifecycle PENDIENTE -> CONFIRMADA -> EN_CURSO -> FINALIZADA', () => {
      const created = service.create(
        {
          roomId: 'room-301',
          guestName: 'Sofía Castro',
          guestEmail: 'sofia@example.com',
          guests: 4,
          checkIn: '2026-12-20',
          checkOut: '2026-12-23',
        },
        fixedNow,
      );

      // Cannot jump directly from PENDIENTE to FINALIZADA
      expect(() => service.updateStatus(created.id, 'FINALIZADA')).toThrow(
        BadRequestException,
      );

      const confirmed = service.updateStatus(created.id, 'CONFIRMADA');
      expect(confirmed.status).toBe('CONFIRMADA');

      const inProgress = service.updateStatus(created.id, 'EN_CURSO');
      expect(inProgress.status).toBe('EN_CURSO');

      // Cannot cancel when EN_CURSO
      expect(() => service.cancel(created.id, fixedNow)).toThrow(
        BadRequestException,
      );

      const finished = service.updateStatus(created.id, 'FINALIZADA');
      expect(finished.status).toBe('FINALIZADA');
    });

    it('cancels free of charge when cancelled at least 48 hours before check-in', () => {
      const created = service.create(
        {
          roomId: 'room-201',
          guestName: 'Diego Torres',
          guestEmail: 'diego@example.com',
          guests: 2,
          checkIn: '2026-12-10',
          checkOut: '2026-12-12',
        },
        fixedNow,
      );

      // Exactly 48 hours before 2026-12-10T15:00:00Z
      const cancelTime = new Date('2026-12-08T15:00:00.000Z');
      const result = service.cancel(created.id, cancelTime);

      expect(result.status).toBe('CANCELADA');
      expect(result.freeCancellation).toBe(true);
      expect(result.cancellationFee).toBe(0);

      // Cannot cancel twice
      expect(() => service.cancel(created.id, cancelTime)).toThrow(
        BadRequestException,
      );
    });

    it('applies a 1-night cancellation fee when cancelled less than 48 hours before check-in', () => {
      const created = service.create(
        {
          roomId: 'room-201',
          guestName: 'Elena Vargas',
          guestEmail: 'elena@example.com',
          guests: 2,
          checkIn: '2026-12-10',
          checkOut: '2026-12-13',
        },
        fixedNow,
      );

      // 24 hours before check-in
      const lateCancelTime = new Date('2026-12-09T15:00:00.000Z');
      const result = service.cancel(created.id, lateCancelTime);

      expect(result.status).toBe('CANCELADA');
      expect(result.freeCancellation).toBe(false);
      expect(result.cancellationFee).toBe(280000);
    });

    it('throws NotFoundException when looking up unknown id or code', () => {
      expect(() => service.findById('res-missing')).toThrow(NotFoundException);
      expect(() => service.findByCode('HB-0000-NONE')).toThrow(NotFoundException);
    });
  });
});
