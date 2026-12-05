import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it } from 'vitest';
import { HotelStoreService } from '../common/hotel-store.service.js';
import {
  parseCreateRoom,
  parseCreateRoomType,
  parseRoomStatus,
  parseUpdateRoom,
  parseUpdateRoomType,
} from './inventory.dto.js';
import { InventoryService } from './inventory.service.js';

describe('InventoryService', () => {
  let store: HotelStoreService;
  let service: InventoryService;

  beforeEach(() => {
    store = new HotelStoreService();
    service = new InventoryService(store);
  });

  describe('tipos de habitación', () => {
    const newType = {
      name: 'Familiar',
      description: 'Habitación para familias',
      capacity: 5,
      baseRate: 320000,
      amenities: ['Wi-Fi'],
    };

    it('lista los 3 tipos semilla', () => {
      expect(service.listRoomTypes()).toHaveLength(3);
    });

    it('crea un tipo nuevo', () => {
      const created = service.createRoomType(newType);
      expect(created.id).toMatch(/^type-/);
      expect(service.listRoomTypes()).toHaveLength(4);
    });

    it('rechaza un nombre de tipo repetido', () => {
      service.createRoomType(newType);
      expect(() => service.createRoomType(newType)).toThrow(ConflictException);
    });

    it('actualiza un tipo y valida el nombre repetido', () => {
      const created = service.createRoomType(newType);
      const updated = service.updateRoomType(created.id, { baseRate: 350000 });
      expect(updated.baseRate).toBe(350000);
      expect(() =>
        service.updateRoomType(created.id, { name: 'Estándar' }),
      ).toThrow(ConflictException);
      expect(
        service.updateRoomType(created.id, { name: 'FAMILIAR' }).name,
      ).toBe('FAMILIAR');
    });

    it('lanza 404 si el tipo no existe', () => {
      expect(() => service.getRoomType('nada')).toThrow(NotFoundException);
    });

    it('no elimina un tipo con habitaciones, sí uno sin ellas', () => {
      expect(() => service.deleteRoomType('type-estandar')).toThrow(
        ConflictException,
      );
      const created = service.createRoomType(newType);
      service.deleteRoomType(created.id);
      expect(service.listRoomTypes()).toHaveLength(3);
    });
  });

  describe('habitaciones', () => {
    it('lista y filtra habitaciones', () => {
      expect(service.listRooms()).toHaveLength(15);
      expect(service.listRooms({ status: 'EN_MANTENIMIENTO' })).toHaveLength(1);
      expect(service.listRooms({ roomTypeId: 'type-suite-bahia' })).toHaveLength(5);
    });

    it('crea una habitación y rechaza número repetido o tipo inexistente', () => {
      const created = service.createRoom({
        number: '106',
        floor: 1,
        roomTypeId: 'type-estandar',
        status: 'DISPONIBLE',
      });
      expect(created.id).toBe('room-106');
      expect(() =>
        service.createRoom({
          number: '106',
          floor: 1,
          roomTypeId: 'type-estandar',
          status: 'DISPONIBLE',
        }),
      ).toThrow(ConflictException);
      expect(() =>
        service.createRoom({
          number: '999',
          floor: 9,
          roomTypeId: 'no-existe',
          status: 'DISPONIBLE',
        }),
      ).toThrow(BadRequestException);
    });

    it('actualiza una habitación validando número y tipo', () => {
      expect(service.updateRoom('room-101', { floor: 2 }).floor).toBe(2);
      expect(service.updateRoom('room-101', { number: '101' }).number).toBe('101');
      expect(() => service.updateRoom('room-101', { number: '102' })).toThrow(
        ConflictException,
      );
      expect(() =>
        service.updateRoom('room-101', { roomTypeId: 'no-existe' }),
      ).toThrow(BadRequestException);
      expect(() => service.updateRoom('room-xyz', { floor: 1 })).toThrow(
        NotFoundException,
      );
    });

    it('cambia el estado operativo', () => {
      expect(service.changeRoomStatus('room-101', 'EN_MANTENIMIENTO').status).toBe(
        'EN_MANTENIMIENTO',
      );
      expect(() => service.changeRoomStatus('room-xyz', 'OCUPADA')).toThrow(
        NotFoundException,
      );
    });

    it('elimina una habitación sin reservas y bloquea la que tiene reservas', () => {
      service.deleteRoom('room-103');
      expect(service.listRooms()).toHaveLength(14);

      store.addReservation({
        id: 'r1',
        code: 'ABC123',
        roomId: 'room-101',
        guestName: 'Ana',
        guestEmail: 'ana@test.com',
        guests: 2,
        checkIn: '2026-12-10',
        checkOut: '2026-12-12',
        nights: 2,
        baseRate: 180000,
        highSeasonSurcharge: 0,
        totalAmount: 360000,
        status: 'CONFIRMADA',
        cancellationFee: 0,
        createdAt: '2026-12-01T00:00:00.000Z',
      });
      expect(() => service.deleteRoom('room-101')).toThrow(ConflictException);
    });
  });
});

describe('validación de entradas (inventory.dto)', () => {
  it('acepta un tipo de habitación válido y recorta espacios', () => {
    const dto = parseCreateRoomType({
      name: '  Junior ',
      description: 'desc',
      capacity: 3,
      baseRate: 200000,
      amenities: ['Wi-Fi '],
    });
    expect(dto.name).toBe('Junior');
    expect(dto.amenities).toEqual(['Wi-Fi']);
  });

  it('rechaza tipos de habitación inválidos', () => {
    expect(() => parseCreateRoomType(null)).toThrow(BadRequestException);
    expect(() => parseCreateRoomType([])).toThrow(BadRequestException);
    expect(() => parseCreateRoomType({})).toThrow(BadRequestException);
    expect(() =>
      parseCreateRoomType({ name: '', description: 'd', capacity: 1, baseRate: 1, amenities: [] }),
    ).toThrow(BadRequestException);
    expect(() =>
      parseCreateRoomType({ name: 'a', description: 'd', capacity: 0, baseRate: 1, amenities: [] }),
    ).toThrow(BadRequestException);
    expect(() =>
      parseCreateRoomType({ name: 'a', description: 'd', capacity: 1, baseRate: -5, amenities: [] }),
    ).toThrow(BadRequestException);
    expect(() =>
      parseCreateRoomType({ name: 'a', description: 'd', capacity: 1, baseRate: 1, amenities: [1] }),
    ).toThrow(BadRequestException);
  });

  it('valida actualizaciones parciales', () => {
    expect(parseUpdateRoomType({ capacity: 4 })).toEqual({ capacity: 4 });
    expect(() => parseUpdateRoomType({})).toThrow(BadRequestException);
  });

  it('valida habitaciones y estados', () => {
    expect(
      parseCreateRoom({ number: '110', floor: 1, roomTypeId: 'type-estandar' }).status,
    ).toBe('DISPONIBLE');
    expect(
      parseCreateRoom({ number: '110', floor: 1, roomTypeId: 't', status: 'OCUPADA' }).status,
    ).toBe('OCUPADA');
    expect(() => parseCreateRoom({ number: '110', floor: 1.5, roomTypeId: 't' })).toThrow(
      BadRequestException,
    );
    expect(() => parseRoomStatus('LIBRE')).toThrow(BadRequestException);
    expect(parseUpdateRoom({ status: 'EN_LIMPIEZA' })).toEqual({ status: 'EN_LIMPIEZA' });
    expect(() => parseUpdateRoom({})).toThrow(BadRequestException);
  });
});

describe('imágenes de los tipos de habitación', () => {
  const base = {
    name: 'Junior',
    description: 'desc',
    capacity: 3,
    baseRate: 200000,
    amenities: ['Wi-Fi'],
  };

  it('guarda por defecto una lista vacía de imágenes', () => {
    const service = new InventoryService(new HotelStoreService());
    expect(service.createRoomType(base).imageUrls).toEqual([]);
  });

  it('valida y conserva las imágenes enviadas', () => {
    expect(
      parseCreateRoomType({ ...base, imageUrls: ['/images/rooms/junior-1.jpg'] })
        .imageUrls,
    ).toEqual(['/images/rooms/junior-1.jpg']);
    expect(() => parseCreateRoomType({ ...base, imageUrls: [1] })).toThrow(
      BadRequestException,
    );
    expect(parseUpdateRoomType({ imageUrls: [] })).toEqual({ imageUrls: [] });
  });
});