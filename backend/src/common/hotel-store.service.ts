import { Injectable } from '@nestjs/common';
import {
  BLOCKING_RESERVATION_STATUSES,
  Reservation,
  Room,
  RoomType,
  dateRangesOverlap,
} from './hotel.types.js';

/**
 * In-memory store with Hotel Bahía default seed data (3 room types, 15 rooms).
 * Designed as an injectable abstraction so the PostgreSQL repository (RF-08)
 * can replace it cleanly without altering availability or reservation logic.
 */
@Injectable()
export class HotelStoreService {
  protected roomTypes: RoomType[] = [];
  protected rooms: Room[] = [];
  protected reservations: Reservation[] = [];

  constructor() {
    this.resetSeedData();
  }

  resetSeedData(): void {
    this.roomTypes = [
      {
        id: 'type-estandar',
        name: 'Estándar',
        description: 'Habitación cómoda con vista a los jardines del hotel.',
        capacity: 2,
        baseRate: 180000,
        amenities: ['Wi-Fi', 'Aire acondicionado', 'TV', 'Baño privado'],
        imageUrls: [
          '/images/rooms/estandar-1.jpg',
          '/images/rooms/estandar-2.jpg',
        ],
      },
      {
        id: 'type-doble-superior',
        name: 'Doble Superior',
        description: 'Amplia habitación ideal para familias o viajes de trabajo.',
        capacity: 4,
        baseRate: 280000,
        amenities: ['Wi-Fi', 'Aire acondicionado', 'TV 50"', 'Minibar', 'Balcón'],
        imageUrls: [
          '/images/rooms/doble-superior-1.jpg',
          '/images/rooms/doble-superior-2.jpg',
        ],
      },
      {
        id: 'type-suite-bahia',
        name: 'Suite Bahía',
        description: 'Suite panorámica con vista al mar y sala privada.',
        capacity: 6,
        baseRate: 450000,
        amenities: [
          'Wi-Fi',
          'Aire acondicionado',
          'Smart TV 65"',
          'Minibar',
          'Jacuzzi',
          'Vista al mar',
        ],
        imageUrls: [
          '/images/rooms/suite-bahia-1.jpg',
          '/images/rooms/suite-bahia-2.jpg',
        ],
      },
    ];

    this.rooms = [
      // Piso 1: Estándar (5 habitaciones)
      { id: 'room-101', number: '101', floor: 1, roomTypeId: 'type-estandar', status: 'DISPONIBLE' },
      { id: 'room-102', number: '102', floor: 1, roomTypeId: 'type-estandar', status: 'DISPONIBLE' },
      { id: 'room-103', number: '103', floor: 1, roomTypeId: 'type-estandar', status: 'DISPONIBLE' },
      { id: 'room-104', number: '104', floor: 1, roomTypeId: 'type-estandar', status: 'EN_LIMPIEZA' },
      { id: 'room-105', number: '105', floor: 1, roomTypeId: 'type-estandar', status: 'EN_MANTENIMIENTO' },
      // Piso 2: Doble Superior (5 habitaciones)
      { id: 'room-201', number: '201', floor: 2, roomTypeId: 'type-doble-superior', status: 'DISPONIBLE' },
      { id: 'room-202', number: '202', floor: 2, roomTypeId: 'type-doble-superior', status: 'DISPONIBLE' },
      { id: 'room-203', number: '203', floor: 2, roomTypeId: 'type-doble-superior', status: 'DISPONIBLE' },
      { id: 'room-204', number: '204', floor: 2, roomTypeId: 'type-doble-superior', status: 'DISPONIBLE' },
      { id: 'room-205', number: '205', floor: 2, roomTypeId: 'type-doble-superior', status: 'DISPONIBLE' },
      // Piso 3: Suite Bahía (5 habitaciones)
      { id: 'room-301', number: '301', floor: 3, roomTypeId: 'type-suite-bahia', status: 'DISPONIBLE' },
      { id: 'room-302', number: '302', floor: 3, roomTypeId: 'type-suite-bahia', status: 'DISPONIBLE' },
      { id: 'room-303', number: '303', floor: 3, roomTypeId: 'type-suite-bahia', status: 'DISPONIBLE' },
      { id: 'room-304', number: '304', floor: 3, roomTypeId: 'type-suite-bahia', status: 'DISPONIBLE' },
      { id: 'room-305', number: '305', floor: 3, roomTypeId: 'type-suite-bahia', status: 'DISPONIBLE' },
    ];

    this.reservations = [];
  }

  getRoomTypes(): RoomType[] {
    return this.roomTypes.map((rt) => ({ ...rt, amenities: [...rt.amenities] }));
  }

  getRoomTypeById(id: string): RoomType | undefined {
    const found = this.roomTypes.find((rt) => rt.id === id);
    return found ? { ...found, amenities: [...found.amenities] } : undefined;
  }

  getRooms(): Room[] {
    return this.rooms.map((r) => ({ ...r }));
  }

  getRoomById(id: string): Room | undefined {
    const found = this.rooms.find((r) => r.id === id);
    return found ? { ...found } : undefined;
  }

  getReservations(): Reservation[] {
    return this.reservations.map((r) => ({ ...r }));
  }

  getReservationById(id: string): Reservation | undefined {
    const found = this.reservations.find((r) => r.id === id);
    return found ? { ...found } : undefined;
  }

  getReservationByCode(code: string): Reservation | undefined {
    const found = this.reservations.find(
      (r) => r.code.toUpperCase() === code.toUpperCase(),
    );
    return found ? { ...found } : undefined;
  }

  hasBlockingOverlap(
    roomId: string,
    checkIn: string,
    checkOut: string,
    excludeReservationId?: string,
  ): boolean {
    return this.reservations.some(
      (res) =>
        res.roomId === roomId &&
        res.id !== excludeReservationId &&
        BLOCKING_RESERVATION_STATUSES.has(res.status) &&
        dateRangesOverlap(res.checkIn, res.checkOut, checkIn, checkOut),
    );
  }

  addReservation(reservation: Reservation): Reservation {
    const copy = { ...reservation };
    this.reservations.push(copy);
    return { ...copy };
  }

  updateReservation(
    id: string,
    patch: Partial<Reservation>,
  ): Reservation | undefined {
    const index = this.reservations.findIndex((r) => r.id === id);
    if (index === -1) {
      return undefined;
    }
    this.reservations[index] = { ...this.reservations[index], ...patch };
    return { ...this.reservations[index] };
  }

    addRoomType(roomType: RoomType): RoomType {
    this.roomTypes.push({ ...roomType, amenities: [...roomType.amenities] });
    return { ...roomType, amenities: [...roomType.amenities] };
  }

  updateRoomType(
    id: string,
    patch: Partial<Omit<RoomType, 'id'>>,
  ): RoomType | undefined {
    const index = this.roomTypes.findIndex((rt) => rt.id === id);
    if (index === -1) {
      return undefined;
    }
    this.roomTypes[index] = { ...this.roomTypes[index], ...patch };
    const updated = this.roomTypes[index];
    return { ...updated, amenities: [...updated.amenities] };
  }

  deleteRoomType(id: string): boolean {
    const index = this.roomTypes.findIndex((rt) => rt.id === id);
    if (index === -1) {
      return false;
    }
    this.roomTypes.splice(index, 1);
    return true;
  }

  addRoom(room: Room): Room {
    this.rooms.push({ ...room });
    return { ...room };
  }

  updateRoom(id: string, patch: Partial<Omit<Room, 'id'>>): Room | undefined {
    const index = this.rooms.findIndex((r) => r.id === id);
    if (index === -1) {
      return undefined;
    }
    this.rooms[index] = { ...this.rooms[index], ...patch };
    return { ...this.rooms[index] };
  }

  deleteRoom(id: string): boolean {
    const index = this.rooms.findIndex((r) => r.id === id);
    if (index === -1) {
      return false;
    }
    this.rooms.splice(index, 1);
    return true;
  }

  hasReservationsForRoom(roomId: string): boolean {
    return this.reservations.some((res) => res.roomId === roomId);
  }
}
