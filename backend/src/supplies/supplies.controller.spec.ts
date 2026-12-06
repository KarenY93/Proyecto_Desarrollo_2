import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it } from 'vitest';
import { HotelStoreService } from '../common/hotel-store.service.js';
import { SuppliesController } from './supplies.controller.js';
import { SuppliesStoreService } from './supplies-store.service.js';
import { SuppliesService } from './supplies.service.js';

describe('SuppliesController', () => {
  let hotel: HotelStoreService;
  let controller: SuppliesController;

  beforeEach(() => {
    hotel = new HotelStoreService();
    controller = new SuppliesController(
      new SuppliesService(hotel, new SuppliesStoreService()),
    );
  });

  it('lista y actualiza artículos', () => {
    expect(controller.listItems()).toHaveLength(7);
    expect(
      controller.updateItem('item-agua', { unitPrice: 4500 }).unitPrice,
    ).toBe(4500);
    expect(() => controller.updateItem('item-agua', {})).toThrow(
      BadRequestException,
    );
  });

  it('consulta y repone existencias de una habitación', () => {
    expect(controller.roomSupplies('room-201').lines).toHaveLength(7);
    const line = controller.restock('room-201', {
      itemId: 'item-agua',
      quantity: 2,
    });
    expect(line.quantity).toBe(8);
  });

  it('registra consumos, consulta la cuenta y muestra alertas', () => {
    hotel.addReservation({
      id: 'res-1',
      code: 'ABC123',
      roomId: 'room-201',
      guestName: 'Ana',
      guestEmail: 'ana@test.com',
      guests: 2,
      checkIn: '2026-12-10',
      checkOut: '2026-12-12',
      nights: 2,
      baseRate: 280000,
      highSeasonSurcharge: 0,
      totalAmount: 560000,
      status: 'EN_CURSO',
      cancellationFee: 0,
      createdAt: '2026-12-01T00:00:00.000Z',
    });
    const result = controller.consume('room-201', {
      itemId: 'item-cerveza',
      reservationId: 'res-1',
      quantity: 1,
    });
    expect(result.consumption.total).toBe(10000);
    expect(result.lowStock).toBe(false);
    expect(controller.charges('res-1').total).toBe(10000);
    expect(controller.alerts()).toEqual([]);
  });
});
