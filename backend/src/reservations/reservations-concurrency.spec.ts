import { ConflictException } from '@nestjs/common';
import { beforeEach, describe, expect, it } from 'vitest';
import { HotelStoreService } from '../common/hotel-store.service.js';
import { ReservationsService } from './reservations.service.js';
import { RoomLockManager } from './room-lock.manager.js';

describe('ReservationsService Concurrency (RF-09)', () => {
  let store: HotelStoreService;
  let service: ReservationsService;
  const fixedNow = new Date('2026-12-01T10:00:00.000Z');

  beforeEach(() => {
    store = new HotelStoreService();
    service = new ReservationsService(store, new RoomLockManager());
  });

  it('allows only one reservation when two simultaneous requests target the same room and dates', async () => {
    const [first, second] = await Promise.allSettled([
      service.create(
        {
          roomId: 'room-101',
          guestName: 'Huésped Uno',
          guestEmail: 'uno@example.com',
          guests: 2,
          checkIn: '2027-01-15',
          checkOut: '2027-01-18',
        },
        fixedNow,
      ),
      service.create(
        {
          roomId: 'room-101',
          guestName: 'Huésped Dos',
          guestEmail: 'dos@example.com',
          guests: 2,
          checkIn: '2027-01-15',
          checkOut: '2027-01-18',
        },
        fixedNow,
      ),
    ]);

    const fulfilled = [first, second].filter((r) => r.status === 'fulfilled');
    const rejected = [first, second].filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(
      ConflictException,
    );

    const persisted = service.findAll();
    expect(persisted).toHaveLength(1);

    // Only the winning reservation can be confirmed
    const confirmed = service.updateStatus(persisted[0].id, 'CONFIRMADA');
    expect(confirmed.status).toBe('CONFIRMADA');
  });

  it('allows only one winner under a burst of 5 simultaneous overlapping requests', async () => {
    const requests = Array.from({ length: 5 }, (_, idx) =>
      service.create(
        {
          roomId: 'room-201',
          guestName: `Huésped ${idx + 1}`,
          guestEmail: `guest${idx + 1}@example.com`,
          guests: 2,
          checkIn: '2027-02-10',
          checkOut: '2027-02-13',
        },
        fixedNow,
      ),
    );

    const results = await Promise.allSettled(requests);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(4);
    expect(service.findAll()).toHaveLength(1);
  });

  it('allows simultaneous reservations for different rooms on the same dates', async () => {
    const results = await Promise.allSettled([
      service.create(
        {
          roomId: 'room-101',
          guestName: 'Ana Pérez',
          guestEmail: 'ana@example.com',
          guests: 2,
          checkIn: '2027-03-01',
          checkOut: '2027-03-04',
        },
        fixedNow,
      ),
      service.create(
        {
          roomId: 'room-102',
          guestName: 'Carlos Ruiz',
          guestEmail: 'carlos@example.com',
          guests: 2,
          checkIn: '2027-03-01',
          checkOut: '2027-03-04',
        },
        fixedNow,
      ),
    ]);

    expect(results.every((r) => r.status === 'fulfilled')).toBe(true);
    expect(service.findAll()).toHaveLength(2);
  });

  it('releases the room lock after cancellation so a new booking succeeds', async () => {
    const winner = await service.create(
      {
        roomId: 'room-301',
        guestName: 'Sofía Castro',
        guestEmail: 'sofia@example.com',
        guests: 4,
        checkIn: '2027-04-10',
        checkOut: '2027-04-12',
      },
      fixedNow,
    );

    service.cancel(winner.id, fixedNow);

    const nextBooking = await service.create(
      {
        roomId: 'room-301',
        guestName: 'Miguel Ángel',
        guestEmail: 'miguel@example.com',
        guests: 3,
        checkIn: '2027-04-10',
        checkOut: '2027-04-12',
      },
      fixedNow,
    );

    expect(nextBooking.status).toBe('PENDIENTE');
    expect(nextBooking.roomId).toBe('room-301');
  });
});
