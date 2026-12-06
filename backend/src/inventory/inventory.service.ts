import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { HotelStoreService } from '../common/hotel-store.service.js';
import type {
  Room,
  RoomOperationalStatus,
  RoomType,
} from '../common/hotel.types.js';
import type {
  CreateRoomDto,
  CreateRoomTypeDto,
  UpdateRoomDto,
  UpdateRoomTypeDto,
} from './inventory.dto.js';

@Injectable()
export class InventoryService {
  constructor(
    @Inject(HotelStoreService) private readonly store: HotelStoreService,
  ) {}

  // ---------- Tipos de habitación ----------

  listRoomTypes(): RoomType[] {
    return this.store.getRoomTypes();
  }

  getRoomType(id: string): RoomType {
    const found = this.store.getRoomTypeById(id);
    if (!found) {
      throw new NotFoundException(`No existe el tipo de habitación "${id}".`);
    }
    return found;
  }

  createRoomType(dto: CreateRoomTypeDto): RoomType {
    this.assertRoomTypeNameAvailable(dto.name);
        return this.store.addRoomType({
      id: `type-${randomUUID()}`,
      ...dto,
      imageUrls: dto.imageUrls ?? [],
    });
  }

  updateRoomType(id: string, dto: UpdateRoomTypeDto): RoomType {
    const current = this.getRoomType(id);
    if (dto.name && dto.name.toLowerCase() !== current.name.toLowerCase()) {
      this.assertRoomTypeNameAvailable(dto.name);
    }
    const updated = this.store.updateRoomType(id, dto);
    return updated as RoomType;
  }

  deleteRoomType(id: string): void {
    this.getRoomType(id);
    const inUse = this.store.getRooms().some((r) => r.roomTypeId === id);
    if (inUse) {
      throw new ConflictException(
        'No se puede eliminar un tipo de habitación que tiene habitaciones asociadas.',
      );
    }
    this.store.deleteRoomType(id);
  }

  // ---------- Habitaciones ----------

  listRooms(filter: {
    status?: RoomOperationalStatus;
    roomTypeId?: string;
  } = {}): Room[] {
    return this.store
      .getRooms()
      .filter((r) => !filter.status || r.status === filter.status)
      .filter((r) => !filter.roomTypeId || r.roomTypeId === filter.roomTypeId);
  }

  getRoom(id: string): Room {
    const found = this.store.getRoomById(id);
    if (!found) {
      throw new NotFoundException(`No existe la habitación "${id}".`);
    }
    return found;
  }

  createRoom(dto: CreateRoomDto): Room {
    this.assertRoomTypeExists(dto.roomTypeId);
    this.assertRoomNumberAvailable(dto.number);
    return this.store.addRoom({ id: `room-${dto.number}`, ...dto });
  }

  updateRoom(id: string, dto: UpdateRoomDto): Room {
    const current = this.getRoom(id);
    if (dto.roomTypeId) {
      this.assertRoomTypeExists(dto.roomTypeId);
    }
    if (dto.number && dto.number !== current.number) {
      this.assertRoomNumberAvailable(dto.number);
    }
    return this.store.updateRoom(id, dto) as Room;
  }

  changeRoomStatus(id: string, status: RoomOperationalStatus): Room {
    this.getRoom(id);
    return this.store.updateRoom(id, { status }) as Room;
  }

  deleteRoom(id: string): void {
    this.getRoom(id);
    if (this.store.hasReservationsForRoom(id)) {
      throw new ConflictException(
        'No se puede eliminar una habitación que tiene reservas asociadas.',
      );
    }
    this.store.deleteRoom(id);
  }

  // ---------- Validaciones internas ----------

  private assertRoomTypeNameAvailable(name: string): void {
    const exists = this.store
      .getRoomTypes()
      .some((rt) => rt.name.toLowerCase() === name.toLowerCase());
    if (exists) {
      throw new ConflictException(`Ya existe un tipo llamado "${name}".`);
    }
  }

  private assertRoomTypeExists(roomTypeId: string): void {
    if (!this.store.getRoomTypeById(roomTypeId)) {
      throw new BadRequestException(
        `El tipo de habitación "${roomTypeId}" no existe.`,
      );
    }
  }

  private assertRoomNumberAvailable(number: string): void {
    if (this.store.getRooms().some((r) => r.number === number)) {
      throw new ConflictException(`Ya existe la habitación número ${number}.`);
    }
  }
}