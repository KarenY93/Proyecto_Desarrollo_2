import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AvailabilityService } from '../availability/availability.service.js';
import { HotelStoreService } from '../common/hotel-store.service.js';
import type { RoomType } from '../common/hotel.types.js';

export interface CatalogQuery {
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  roomTypeId?: string;
  minPrice?: number;
  maxPrice?: number;
}

export interface CatalogItem {
  id: string;
  name: string;
  description: string;
  capacity: number;
  baseRate: number;
  amenities: string[];
  imageUrls: string[];
  /** Solo se incluye cuando la consulta trae fechas. */
  availableRooms?: number;
}

@Injectable()
export class CatalogService {
  constructor(
    @Inject(HotelStoreService) private readonly store: HotelStoreService,
    @Inject(AvailabilityService)
    private readonly availability: AvailabilityService,
  ) {}

  list(query: CatalogQuery = {}): CatalogItem[] {
    this.validate(query);

    let availableByType: Map<string, number> | undefined;
    if (query.checkIn !== undefined && query.checkOut !== undefined) {
      const result = this.availability.findAvailableRooms({
        checkIn: query.checkIn,
        checkOut: query.checkOut,
        guests: query.guests,
        roomTypeId: query.roomTypeId,
      });
      availableByType = new Map<string, number>();
      for (const room of result.rooms) {
        const current = availableByType.get(room.roomType.id) ?? 0;
        availableByType.set(room.roomType.id, current + 1);
      }
    }

    return this.store
      .getRoomTypes()
      .filter((rt) => query.roomTypeId === undefined || rt.id === query.roomTypeId)
      .filter((rt) => query.guests === undefined || rt.capacity >= query.guests)
      .filter((rt) => query.minPrice === undefined || rt.baseRate >= query.minPrice)
      .filter((rt) => query.maxPrice === undefined || rt.baseRate <= query.maxPrice)
      .filter((rt) => !availableByType || (availableByType.get(rt.id) ?? 0) > 0)
      .map((rt) => this.toItem(rt, availableByType?.get(rt.id)))
      .sort((a, b) => a.baseRate - b.baseRate);
  }

  getRoomType(id: string): CatalogItem {
    const found = this.store.getRoomTypeById(id);
    if (!found) {
      throw new NotFoundException(`No existe el tipo de habitación "${id}".`);
    }
    return this.toItem(found);
  }

  private toItem(roomType: RoomType, availableRooms?: number): CatalogItem {
    const item: CatalogItem = {
      id: roomType.id,
      name: roomType.name,
      description: roomType.description,
      capacity: roomType.capacity,
      baseRate: roomType.baseRate,
      amenities: [...roomType.amenities],
      imageUrls: [...(roomType.imageUrls ?? [])],
    };
    if (availableRooms !== undefined) {
      item.availableRooms = availableRooms;
    }
    return item;
  }

  private validate(query: CatalogQuery): void {
    if ((query.checkIn === undefined) !== (query.checkOut === undefined)) {
      throw new BadRequestException(
        'checkIn y checkOut deben enviarse juntos (YYYY-MM-DD).',
      );
    }
    if (
      query.guests !== undefined &&
      (!Number.isInteger(query.guests) || query.guests < 1)
    ) {
      throw new BadRequestException('guests debe ser un entero mayor o igual a 1.');
    }
    if (
      query.minPrice !== undefined &&
      (!Number.isFinite(query.minPrice) || query.minPrice < 0)
    ) {
      throw new BadRequestException('minPrice debe ser un número mayor o igual a 0.');
    }
    if (
      query.maxPrice !== undefined &&
      (!Number.isFinite(query.maxPrice) || query.maxPrice < 0)
    ) {
      throw new BadRequestException('maxPrice debe ser un número mayor o igual a 0.');
    }
    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      query.minPrice > query.maxPrice
    ) {
      throw new BadRequestException('minPrice no puede ser mayor que maxPrice.');
    }
  }
}