import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it } from 'vitest';
import { HotelStoreService } from '../common/hotel-store.service.js';
import type { Reservation } from '../common/hotel.types.js';
import { ReservationsService } from '../reservations/reservations.service.js';
import { SuppliesStoreService } from '../supplies/supplies-store.service.js';
import { SuppliesService } from '../supplies/supplies.service.js';
import { ReceptionService } from './reception.service.js';

const NOW = new Date('2026-12-10T15:00:00.000Z');
const DAY_2 = new Date('2026-12-11T15:00:00.000Z');

function reservation(overrides: Partial<Reservation> = {}): Reservation {
  return {
    id: 'res-1',
    code: 'HB-2026-ABC123',
    roomId: 'room-201',
    guestName: 'Ana Gómez',
    guestEmail: 'ana@test.com',
    guests: 2,
    checkIn: '2026-12-10',
    checkOut: '2026-12-12',
    nights: 2,
    baseRate: 280000,
    highSeasonSurcharge: 140000,
    totalAmount: 700000,
    status: 'CONFIRMADA',
    cancellationFee: 0,
    createdAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('ReceptionService', () => {
  let hotel: HotelStoreService;
  let supplies: SuppliesService;
  let service: ReceptionService;

  beforeEach(() => {
    hotel = new HotelStoreService();
    supplies = new SuppliesService(hotel, new SuppliesStoreService());
    service = new ReceptionService(
      hotel,
      new ReservationsService(hotel),
      supplies,
    );
    hotel.addReservation(reservation());
  });

  describe('check-in', () => {
    it('deja la reserva en curso y la habitación ocupada', () => {
      const result = service.checkIn('res-1', NOW);
      expect(result.reservation.status).toBe('EN_CURSO');
      expect(result.room).toMatchObject({ id: 'room-201', status: 'OCUPADA' });
      expect(hotel.getReservationById('res-1')?.status).toBe('EN_CURSO');
      expect(hotel.getRoomById('room-201')?.status).toBe('OCUPADA');
    });

    it('rechaza reservas inexistentes o no confirmadas', () => {
      expect(() => service.checkIn('nada', NOW)).toThrow(NotFoundException);
      hotel.updateReservation('res-1', { status: 'PENDIENTE' });
      expect(() => service.checkIn('res-1', NOW)).toThrow(ConflictException);
    });

    it('no permite ingresar antes de la entrada ni después de la salida', () => {
      expect(() =>
        service.checkIn('res-1', new Date('2026-12-09T12:00:00.000Z')),
      ).toThrow(ConflictException);
      expect(() =>
        service.checkIn('res-1', new Date('2026-12-12T12:00:00.000Z')),
      ).toThrow(ConflictException);
    });

    it('exige que la habitación esté disponible', () => {
      hotel.updateRoom('room-201', { status: 'EN_LIMPIEZA' });
      expect(() => service.checkIn('res-1', NOW)).toThrow(ConflictException);
    });
  });

  describe('check-out', () => {
    it('finaliza la estadía, manda la habitación a limpieza y devuelve la cuenta', () => {
      service.checkIn('res-1', NOW);
      supplies.registerMinibarConsumption('room-201', {
        itemId: 'item-agua',
        reservationId: 'res-1',
        quantity: 2,
      });

      const result = service.checkOut('res-1', NOW);
      expect(result.reservation.status).toBe('FINALIZADA');
      expect(result.room).toMatchObject({
        id: 'room-201',
        status: 'EN_LIMPIEZA',
      });
      expect(result.account).toMatchObject({
        status: 'FINALIZADA',
        consumptionsTotal: 8000,
        total: 708000,
      });
    });

    it('rechaza estadías que no están en curso o no existen', () => {
      expect(() => service.checkOut('res-1', NOW)).toThrow(ConflictException);
      expect(() => service.checkOut('nada', NOW)).toThrow(NotFoundException);
    });
  });

  describe('cambio de habitación', () => {
    beforeEach(() => {
      service.checkIn('res-1', NOW);
    });

    it('mueve la estadía, libera la anterior y ocupa la nueva sin cambiar la tarifa', () => {
      const result = service.changeRoom('res-1', 'room-203', DAY_2);
      expect(result.reservation.roomId).toBe('room-203');
      expect(result.reservation.totalAmount).toBe(700000);
      expect(result.previousRoom).toMatchObject({
        id: 'room-201',
        status: 'EN_LIMPIEZA',
      });
      expect(result.room).toMatchObject({ id: 'room-203', status: 'OCUPADA' });
      expect(hotel.getReservationById('res-1')?.roomId).toBe('room-203');
    });

    it('rechaza cambios inválidos', () => {
      expect(() => service.changeRoom('nada', 'room-202', NOW)).toThrow(
        NotFoundException,
      );
      expect(() => service.changeRoom('res-1', 'room-201', NOW)).toThrow(
        BadRequestException,
      );
      expect(() => service.changeRoom('res-1', 'room-xyz', NOW)).toThrow(
        NotFoundException,
      );
      expect(() => service.changeRoom('res-1', 'room-105', NOW)).toThrow(
        ConflictException,
      );
    });

    it('solo permite cambiar estadías en curso', () => {
      hotel.updateReservation('res-1', { status: 'CONFIRMADA' });
      expect(() => service.changeRoom('res-1', 'room-202', NOW)).toThrow(
        ConflictException,
      );
    });

    it('rechaza una habitación sin capacidad suficiente', () => {
      hotel.updateReservation('res-1', { guests: 3 });
      expect(() => service.changeRoom('res-1', 'room-101', NOW)).toThrow(
        BadRequestException,
      );
    });

    it('rechaza una habitación de tipo desconocido', () => {
      hotel.addRoom({
        id: 'room-999',
        number: '999',
        floor: 9,
        roomTypeId: 'no-existe',
        status: 'DISPONIBLE',
      });
      expect(() => service.changeRoom('res-1', 'room-999', NOW)).toThrow(
        NotFoundException,
      );
    });

    it('rechaza si la nueva habitación tiene otra reserva en las noches restantes', () => {
      hotel.addReservation(
        reservation({
          id: 'res-2',
          code: 'HB-2026-XYZ789',
          roomId: 'room-202',
          checkIn: '2026-12-11',
          checkOut: '2026-12-13',
        }),
      );
      expect(() => service.changeRoom('res-1', 'room-202', NOW)).toThrow(
        ConflictException,
      );
    });

    it('sin noches restantes no revisa solapamientos', () => {
      hotel.addReservation(
        reservation({
          id: 'res-2',
          code: 'HB-2026-XYZ789',
          roomId: 'room-202',
          checkIn: '2026-12-11',
          checkOut: '2026-12-13',
        }),
      );
      const result = service.changeRoom(
        'res-1',
        'room-202',
        new Date('2026-12-13T10:00:00.000Z'),
      );
      expect(result.room.id).toBe('room-202');
    });
  });

  describe('cuenta', () => {
    it('suma hospedaje y consumos de una estadía en curso', () => {
      service.checkIn('res-1', NOW);
      supplies.registerMinibarConsumption('room-201', {
        itemId: 'item-agua',
        reservationId: 'res-1',
        quantity: 2,
      });
      const account = service.getAccount('res-1', NOW);
      expect(account).toMatchObject({
        code: 'HB-2026-ABC123',
        roomNumber: '201',
        roomTypeName: 'Doble Superior',
        nights: 2,
        consumptionsTotal: 8000,
        total: 708000,
        issuedAt: NOW.toISOString(),
      });
      expect(account.lodging).toEqual({
        baseRate: 280000,
        baseSubtotal: 560000,
        highSeasonSurcharge: 140000,
        total: 700000,
      });
    });

    it('solo existe para estadías en curso o finalizadas', () => {
      expect(() => service.getAccount('res-1', NOW)).toThrow(ConflictException);
      expect(() => service.getAccount('nada', NOW)).toThrow(NotFoundException);
    });

    it('usa el id del tipo si el tipo de la habitación ya no existe', () => {
      hotel.addRoom({
        id: 'room-999',
        number: '999',
        floor: 9,
        roomTypeId: 'no-existe',
        status: 'OCUPADA',
      });
      hotel.addReservation(
        reservation({
          id: 'res-9',
          code: 'HB-2026-NOEXIS',
          roomId: 'room-999',
          status: 'EN_CURSO',
        }),
      );
      expect(service.getAccount('res-9', NOW).roomTypeName).toBe('no-existe');
    });

    it('genera el PDF de la cuenta', () => {
      service.checkIn('res-1', NOW);
      const { filename, content } = service.getAccountPdf('res-1', NOW);
      expect(filename).toBe('cuenta-HB-2026-ABC123.pdf');
      const text = content.toString('latin1');
      expect(text.startsWith('%PDF-')).toBe(true);
      expect(text).toContain('TOTAL A PAGAR');
      expect(text).toContain('$700.000');
    });
  });
});
