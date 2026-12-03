import { beforeEach, describe, expect, it } from 'vitest';
import { HotelStoreService } from '../common/hotel-store.service.js';
import { ReservationsController } from './reservations.controller.js';
import { ReservationsService } from './reservations.service.js';

describe('ReservationsController (RF-03)', () => {
  let controller: ReservationsController;

  beforeEach(() => {
    const store = new HotelStoreService();
    const service = new ReservationsService(store);
    controller = new ReservationsController(service);
  });

  it('creates, quotes, lists, transitions, and cancels a reservation', async () => {
    const quote = controller.getQuote('room-101', '2027-01-10', '2027-01-12');
    expect(quote.nights).toBe(2);
    expect(quote.highSeasonSurcharge).toBe(90000);

    const created = await controller.create({
      roomId: 'room-101',
      guestName: 'Camila Gómez',
      guestEmail: 'camila@example.com',
      guests: 2,
      checkIn: '2027-01-10',
      checkOut: '2027-01-12',
    });

    expect(controller.findAll().length).toBe(1);
    expect(controller.findById(created.id).code).toBe(created.code);
    expect(controller.findByCode(created.code).id).toBe(created.id);

    const confirmed = controller.updateStatus(created.id, {
      status: 'CONFIRMADA',
    });
    expect(confirmed.status).toBe('CONFIRMADA');

    const cancelled = controller.cancel(created.id);
    expect(cancelled.status).toBe('CANCELADA');
    expect(cancelled.freeCancellation).toBe(true);
  });
});
