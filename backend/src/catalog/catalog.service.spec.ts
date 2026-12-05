import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it } from 'vitest';
import { AvailabilityService } from '../availability/availability.service.js';
import { HotelStoreService } from '../common/hotel-store.service.js';
import type { Reservation } from '../common/hotel.types.js';
import { CatalogService } from './catalog.service.js';

function reservation(id: string, roomId: string): Reservation {
  return {
    id,
    code: `COD-${id}`,
    roomId,
    guestName: 'Ana',
    guestEmail: 'ana@test.com',
    guests: 2,
    checkIn: '2026-12-10',
    checkOut: '2026-12-15',
    nights: 5,
    baseRate: 450000,
    highSeasonSurcharge: 0,
    totalAmount: 2250000,
    status: 'CONFIRMADA',
    cancellationFee: 0,
    createdAt: '2026-12-01T00:00:00.000Z',
  };
}

describe('CatalogService', () => {
  let store: HotelStoreService;
  let service: CatalogService;

  beforeEach(() => {
    store = new HotelStoreService();
    service = new CatalogService(store, new AvailabilityService(store));
  });

  it('lista los 3 tipos ordenados por tarifa, con imágenes', () => {
    const items = service.list();
    expect(items.map((i) => i.id)).toEqual([
      'type-estandar',
      'type-doble-superior',
      'type-suite-bahia',
    ]);
    for (const item of items) {
      expect(item.imageUrls).toBeInstanceOf(Array);
      expect(item.availableRooms).toBeUndefined();
    }
  });

  it('devuelve una lista vacía de imágenes si el tipo no tiene', () => {
    store.addRoomType({
      id: 'type-x',
      name: 'X',
      description: 'd',
      capacity: 1,
      baseRate: 100,
      amenities: [],
    });
    const item = service.getRoomType('type-x');
    expect(item.imageUrls).toEqual([]);
  });

  it('filtra por huéspedes', () => {
    expect(service.list({ guests: 5 }).map((i) => i.id)).toEqual([
      'type-suite-bahia',
    ]);
    expect(service.list({ guests: 3 })).toHaveLength(2);
  });

  it('filtra por tipo', () => {
    expect(service.list({ roomTypeId: 'type-estandar' })).toHaveLength(1);
    expect(service.list({ roomTypeId: 'no-existe' })).toHaveLength(0);
  });

  it('filtra por precio mínimo, máximo y rango', () => {
    expect(service.list({ minPrice: 200000 })).toHaveLength(2);
    expect(service.list({ maxPrice: 200000 }).map((i) => i.id)).toEqual([
      'type-estandar',
    ]);
    expect(
      service.list({ minPrice: 200000, maxPrice: 300000 }).map((i) => i.id),
    ).toEqual(['type-doble-superior']);
  });

  it('con fechas incluye cuántas habitaciones libres hay por tipo', () => {
    const items = service.list({ checkIn: '2026-12-10', checkOut: '2026-12-12' });
    const byId = Object.fromEntries(items.map((i) => [i.id, i.availableRooms]));
    // La 105 está en mantenimiento, por eso Estándar tiene 4 y no 5.
    expect(byId).toEqual({
      'type-estandar': 4,
      'type-doble-superior': 5,
      'type-suite-bahia': 5,
    });
  });

  it('excluye los tipos sin habitaciones libres en esas fechas', () => {
    ['301', '302', '303', '304', '305'].forEach((n) =>
      store.addReservation(reservation(`r${n}`, `room-${n}`)),
    );
    const items = service.list({ checkIn: '2026-12-11', checkOut: '2026-12-13' });
    expect(items.map((i) => i.id)).not.toContain('type-suite-bahia');
    expect(items).toHaveLength(2);
  });

  it('combina fechas con huéspedes', () => {
    const items = service.list({
      checkIn: '2026-12-10',
      checkOut: '2026-12-12',
      guests: 5,
    });
    expect(items).toHaveLength(1);
    expect(items[0].availableRooms).toBe(5);
  });

  it('rechaza consultas inválidas', () => {
    expect(() => service.list({ checkIn: '2026-12-10' })).toThrow(BadRequestException);
    expect(() => service.list({ checkOut: '2026-12-10' })).toThrow(BadRequestException);
    expect(() => service.list({ guests: 0 })).toThrow(BadRequestException);
    expect(() => service.list({ guests: Number.NaN })).toThrow(BadRequestException);
    expect(() => service.list({ minPrice: -1 })).toThrow(BadRequestException);
    expect(() => service.list({ minPrice: Number.NaN })).toThrow(BadRequestException);
    expect(() => service.list({ maxPrice: -1 })).toThrow(BadRequestException);
    expect(() => service.list({ maxPrice: Number.NaN })).toThrow(BadRequestException);
    expect(() => service.list({ minPrice: 500, maxPrice: 100 })).toThrow(
      BadRequestException,
    );
    expect(() =>
      service.list({ checkIn: '2026-12-15', checkOut: '2026-12-10' }),
    ).toThrow(BadRequestException);
    expect(() =>
      service.list({ checkIn: 'hola', checkOut: '2026-12-10' }),
    ).toThrow(BadRequestException);
  });

  it('devuelve el detalle de un tipo o 404', () => {
    expect(service.getRoomType('type-estandar').name).toBe('Estándar');
    expect(() => service.getRoomType('nada')).toThrow(NotFoundException);
  });
});