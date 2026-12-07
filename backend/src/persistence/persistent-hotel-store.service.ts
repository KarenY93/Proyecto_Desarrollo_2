import { Inject, Injectable, Optional } from '@nestjs/common';
import { HotelStoreService } from '../common/hotel-store.service.js';
import type { Reservation, Room, RoomType } from '../common/hotel.types.js';
import { PersistenceService } from './persistence.service.js';
import type { SqlStatement } from './persistence.service.js';
import {
  deleteRoom,
  deleteRoomType,
  upsertReservation,
  upsertRoom,
  upsertRoomType,
} from './persistence.sql.js';
import type { HotelSnapshot } from './persistence.sql.js';

/**
 * HotelStoreService con respaldo en PostgreSQL: cada cambio en memoria se
 * encola para guardarse. Sin PersistenceService (pruebas) se comporta igual
 * que el almacén en memoria.
 */
@Injectable()
export class PersistentHotelStoreService extends HotelStoreService {
  constructor(
    @Optional()
    @Inject(PersistenceService)
    private readonly persistence?: PersistenceService,
  ) {
    super();
  }

  override addReservation(reservation: Reservation): Reservation {
    const saved = super.addReservation(reservation);
    this.save([upsertReservation(saved)]);
    return saved;
  }

  override updateReservation(
    id: string,
    patch: Partial<Reservation>,
  ): Reservation | undefined {
    const updated = super.updateReservation(id, patch);
    if (updated) {
      this.save([upsertReservation(updated)]);
    }
    return updated;
  }

  override addRoomType(roomType: RoomType): RoomType {
    const saved = super.addRoomType(roomType);
    this.save([upsertRoomType(saved)]);
    return saved;
  }

  override updateRoomType(
    id: string,
    patch: Partial<Omit<RoomType, 'id'>>,
  ): RoomType | undefined {
    const updated = super.updateRoomType(id, patch);
    if (updated) {
      this.save([upsertRoomType(updated)]);
    }
    return updated;
  }

  override deleteRoomType(id: string): boolean {
    const deleted = super.deleteRoomType(id);
    if (deleted) {
      this.save([deleteRoomType(id)]);
    }
    return deleted;
  }

  override addRoom(room: Room): Room {
    const saved = super.addRoom(room);
    this.save([upsertRoom(saved)]);
    return saved;
  }

  override updateRoom(
    id: string,
    patch: Partial<Omit<Room, 'id'>>,
  ): Room | undefined {
    const updated = super.updateRoom(id, patch);
    if (updated) {
      this.save([upsertRoom(updated)]);
    }
    return updated;
  }

  override deleteRoom(id: string): boolean {
    const deleted = super.deleteRoom(id);
    if (deleted) {
      this.save([deleteRoom(id)]);
    }
    return deleted;
  }

  /** Reemplaza el contenido en memoria (carga desde la base de datos). */
  loadSnapshot(snapshot: HotelSnapshot): void {
    this.roomTypes = snapshot.roomTypes;
    this.rooms = snapshot.rooms;
    this.reservations = snapshot.reservations;
  }

  exportSnapshot(): HotelSnapshot {
    return {
      roomTypes: this.getRoomTypes(),
      rooms: this.getRooms(),
      reservations: this.getReservations(),
    };
  }

  private save(statements: SqlStatement[]): void {
    this.persistence?.enqueue(statements);
  }
}
