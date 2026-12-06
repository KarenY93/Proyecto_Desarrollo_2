import { BadRequestException, StreamableFile } from '@nestjs/common';
import { beforeEach, describe, expect, it } from 'vitest';
import { HotelStoreService } from '../common/hotel-store.service.js';
import { formatIsoDate } from '../common/hotel.types.js';
import { ReservationsService } from '../reservations/reservations.service.js';
import { SuppliesStoreService } from '../supplies/supplies-store.service.js';
import { SuppliesService } from '../supplies/supplies.service.js';
import { ReceptionController } from './reception.controller.js';
import { ReceptionService } from './reception.service.js';

function day(offset: number): string {
  return formatIsoDate(new Date(Date.now() + offset * 24 * 60 * 60 * 1000));
}

describe('ReceptionController', () => {
  let controller: ReceptionController;

  beforeEach(() => {
    const hotel = new HotelStoreService();
    controller = new ReceptionController(
      new ReceptionService(
        hotel,
        new ReservationsService(hotel),
        new SuppliesService(hotel, new SuppliesStoreService()),
      ),
    );
    hotel.addReservation({
      id: 'res-1',
      code: 'HB-2026-ABC123',
      roomId: 'room-201',
      guestName: 'Ana Gómez',
      guestEmail: 'ana@test.com',
      guests: 2,
      checkIn: day(0),
      checkOut: day(2),
      nights: 2,
      baseRate: 280000,
      highSeasonSurcharge: 140000,
      totalAmount: 700000,
      status: 'CONFIRMADA',
      cancellationFee: 0,
      createdAt: '2026-12-01T00:00:00.000Z',
    });
  });

  it('recorre check-in, cuenta, PDF y check-out', () => {
    expect(controller.checkIn('res-1').room.status).toBe('OCUPADA');
    expect(controller.account('res-1').total).toBe(700000);

    const pdf = controller.accountPdf('res-1');
    expect(pdf).toBeInstanceOf(StreamableFile);
    const headers = pdf.getHeaders();
    expect(headers.type).toBe('application/pdf');
    expect(headers.disposition).toContain('cuenta-HB-2026-ABC123.pdf');

    const out = controller.checkOut('res-1');
    expect(out.reservation.status).toBe('FINALIZADA');
    expect(out.room.status).toBe('EN_LIMPIEZA');
    expect(out.account.total).toBe(700000);
  });

  it('cambia de habitación validando el cuerpo', () => {
    controller.checkIn('res-1');
    expect(() => controller.changeRoom('res-1', {})).toThrow(
      BadRequestException,
    );
    const result = controller.changeRoom('res-1', { roomId: 'room-202' });
    expect(result.reservation.roomId).toBe('room-202');
  });
});
