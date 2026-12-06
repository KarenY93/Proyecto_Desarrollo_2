import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it } from 'vitest';
import { HotelStoreService } from '../common/hotel-store.service.js';
import type { Reservation } from '../common/hotel.types.js';
import { SuppliesStoreService } from './supplies-store.service.js';
import { SuppliesService } from './supplies.service.js';

function reservation(overrides: Partial<Reservation> = {}): Reservation {
  return {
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
    ...overrides,
  };
}

describe('SuppliesService', () => {
  let hotel: HotelStoreService;
  let service: SuppliesService;

  beforeEach(() => {
    hotel = new HotelStoreService();
    service = new SuppliesService(hotel, new SuppliesStoreService());
  });

  describe('artículos', () => {
    it('lista los 7 artículos de dotación', () => {
      expect(service.listItems()).toHaveLength(7);
    });

    it('actualiza umbral y precio, y rechaza artículos inexistentes', () => {
      const updated = service.updateItem('item-agua', {
        minStock: 3,
        unitPrice: 5000,
      });
      expect(updated).toMatchObject({ minStock: 3, unitPrice: 5000 });
      expect(() => service.updateItem('nada', { minStock: 1 })).toThrow(
        NotFoundException,
      );
    });
  });

  describe('existencias por habitación', () => {
    it('dota el minibar solo en tipos que lo incluyen', () => {
      const estandar = service.getRoomSupplies('room-101');
      expect(estandar.roomNumber).toBe('101');
      expect(estandar.lines).toHaveLength(3);
      expect(estandar.lowStockCount).toBe(0);

      const doble = service.getRoomSupplies('room-201');
      expect(doble.lines).toHaveLength(7);
      expect(doble.lines.find((l) => l.itemId === 'item-agua')?.quantity).toBe(
        6,
      );
    });

    it('no dota minibar si el tipo de la habitación no existe', () => {
      hotel.addRoom({
        id: 'room-999',
        number: '999',
        floor: 9,
        roomTypeId: 'no-existe',
        status: 'DISPONIBLE',
      });
      expect(service.getRoomSupplies('room-999').lines).toHaveLength(3);
    });

    it('lanza 404 si la habitación no existe', () => {
      expect(() => service.getRoomSupplies('room-xyz')).toThrow(
        NotFoundException,
      );
    });

    it('repone existencias', () => {
      const line = service.restock('room-101', {
        itemId: 'item-kit-aseo',
        quantity: 3,
      });
      expect(line.quantity).toBe(7);
      const again = service.getRoomSupplies('room-101');
      expect(
        again.lines.find((l) => l.itemId === 'item-kit-aseo')?.quantity,
      ).toBe(7);
    });

    it('rechaza reposiciones inválidas', () => {
      expect(() =>
        service.restock('room-101', { itemId: 'item-agua', quantity: 1 }),
      ).toThrow(BadRequestException);
      expect(() =>
        service.restock('room-101', { itemId: 'nada', quantity: 1 }),
      ).toThrow(NotFoundException);
      expect(() =>
        service.restock('room-xyz', { itemId: 'item-agua', quantity: 1 }),
      ).toThrow(NotFoundException);
    });
  });

  describe('consumo del minibar', () => {
    beforeEach(() => {
      hotel.addReservation(reservation());
    });

    it('descuenta existencias, calcula el total y avisa cuando queda poco', () => {
      const first = service.registerMinibarConsumption('room-201', {
        itemId: 'item-agua',
        reservationId: 'res-1',
        quantity: 2,
      });
      expect(first.remaining).toBe(4);
      expect(first.lowStock).toBe(false);
      expect(first.consumption.total).toBe(8000);

      const second = service.registerMinibarConsumption('room-201', {
        itemId: 'item-agua',
        reservationId: 'res-1',
        quantity: 2,
      });
      expect(second.remaining).toBe(2);
      expect(second.lowStock).toBe(true);

      const charges = service.getReservationCharges('res-1');
      expect(charges.consumptions).toHaveLength(2);
      expect(charges.total).toBe(16000);
    });

    it('rechaza consumos que no se pueden cargar', () => {
      const base = { itemId: 'item-agua', reservationId: 'res-1', quantity: 1 };
      expect(() =>
        service.registerMinibarConsumption('room-xyz', base),
      ).toThrow(NotFoundException);
      expect(() =>
        service.registerMinibarConsumption('room-201', {
          ...base,
          itemId: 'nada',
        }),
      ).toThrow(NotFoundException);
      expect(() =>
        service.registerMinibarConsumption('room-201', {
          ...base,
          itemId: 'item-kit-aseo',
        }),
      ).toThrow(BadRequestException);
      expect(() =>
        service.registerMinibarConsumption('room-201', {
          ...base,
          reservationId: 'no-existe',
        }),
      ).toThrow(NotFoundException);
      expect(() =>
        service.registerMinibarConsumption('room-202', base),
      ).toThrow(BadRequestException);
    });

    it('exige que la estadía esté en curso', () => {
      hotel.updateReservation('res-1', { status: 'CONFIRMADA' });
      expect(() =>
        service.registerMinibarConsumption('room-201', {
          itemId: 'item-agua',
          reservationId: 'res-1',
          quantity: 1,
        }),
      ).toThrow(ConflictException);
    });

    it('rechaza habitaciones sin minibar y existencias insuficientes', () => {
      hotel.addReservation(
        reservation({ id: 'res-2', code: 'XYZ789', roomId: 'room-101' }),
      );
      expect(() =>
        service.registerMinibarConsumption('room-101', {
          itemId: 'item-agua',
          reservationId: 'res-2',
          quantity: 1,
        }),
      ).toThrow(BadRequestException);
      expect(() =>
        service.registerMinibarConsumption('room-201', {
          itemId: 'item-agua',
          reservationId: 'res-1',
          quantity: 7,
        }),
      ).toThrow(ConflictException);
    });
  });

  describe('cuenta de la reserva', () => {
    it('devuelve total 0 si no hay consumos y 404 si la reserva no existe', () => {
      hotel.addReservation(reservation());
      expect(service.getReservationCharges('res-1')).toEqual({
        reservationId: 'res-1',
        consumptions: [],
        total: 0,
      });
      expect(() => service.getReservationCharges('nada')).toThrow(
        NotFoundException,
      );
    });
  });

  describe('alertas de existencias bajas', () => {
    it('no hay alertas con la dotación inicial', () => {
      expect(service.listLowStockAlerts()).toEqual([]);
    });

    it('alerta cuando el consumo deja existencias en el umbral', () => {
      hotel.addReservation(reservation());
      service.registerMinibarConsumption('room-201', {
        itemId: 'item-agua',
        reservationId: 'res-1',
        quantity: 4,
      });
      expect(service.listLowStockAlerts()).toEqual([
        {
          roomId: 'room-201',
          roomNumber: '201',
          itemId: 'item-agua',
          itemName: 'Agua 600 ml',
          quantity: 2,
          minStock: 2,
        },
      ]);
    });

    it('al subir el umbral, alerta en todas las habitaciones', () => {
      service.updateItem('item-kit-aseo', { minStock: 4 });
      expect(service.listLowStockAlerts()).toHaveLength(15);
    });
  });
});
