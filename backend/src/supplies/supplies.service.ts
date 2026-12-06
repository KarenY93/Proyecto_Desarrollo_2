import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { HotelStoreService } from '../common/hotel-store.service.js';
import type { Room } from '../common/hotel.types.js';
import type {
  MinibarConsumptionDto,
  RestockDto,
  UpdateSupplyItemDto,
} from './supplies.dto.js';
import { SuppliesStoreService } from './supplies-store.service.js';
import type {
  LowStockAlert,
  MinibarConsumptionResult,
  ReservationCharges,
  RoomSupplies,
  StockLine,
  SupplyItem,
} from './supplies.types.js';

@Injectable()
export class SuppliesService {
  constructor(
    @Inject(HotelStoreService) private readonly hotel: HotelStoreService,
    @Inject(SuppliesStoreService) private readonly store: SuppliesStoreService,
  ) {}

  // ---------- Catálogo de artículos ----------

  listItems(): SupplyItem[] {
    return this.store.getItems();
  }

  updateItem(itemId: string, dto: UpdateSupplyItemDto): SupplyItem {
    this.requireItem(itemId);
    return this.store.updateItem(itemId, dto) as SupplyItem;
  }

  // ---------- Existencias por habitación ----------

  getRoomSupplies(roomId: string): RoomSupplies {
    const room = this.requireRoom(roomId);
    const lines = this.buildLines(this.ensureStock(room));
    return {
      roomId: room.id,
      roomNumber: room.number,
      lowStockCount: lines.filter((line) => line.lowStock).length,
      lines,
    };
  }

  restock(roomId: string, dto: RestockDto): StockLine {
    const room = this.requireRoom(roomId);
    const item = this.requireItem(dto.itemId);
    const stock = this.ensureStock(room);
    const current = stock.get(item.id);
    if (current === undefined) {
      throw new BadRequestException(
        `La habitación ${room.number} no maneja "${item.name}".`,
      );
    }
    const quantity = current + dto.quantity;
    stock.set(item.id, quantity);
    this.store.setRoomStock(room.id, stock);
    return this.toLine(item, quantity);
  }

  // ---------- Minibar ----------

  registerMinibarConsumption(
    roomId: string,
    dto: MinibarConsumptionDto,
  ): MinibarConsumptionResult {
    const room = this.requireRoom(roomId);
    const item = this.requireItem(dto.itemId);
    if (item.category !== 'MINIBAR') {
      throw new BadRequestException(
        'Solo los artículos del minibar se pueden cargar a la cuenta.',
      );
    }

    const reservation = this.hotel.getReservationById(dto.reservationId);
    if (!reservation) {
      throw new NotFoundException(
        `No existe la reserva "${dto.reservationId}".`,
      );
    }
    if (reservation.roomId !== room.id) {
      throw new BadRequestException(
        `La reserva ${reservation.code} no corresponde a la habitación ${room.number}.`,
      );
    }
    if (reservation.status !== 'EN_CURSO') {
      throw new ConflictException(
        'Solo se pueden cargar consumos a una estadía en curso (con check-in realizado).',
      );
    }

    const stock = this.ensureStock(room);
    const available = stock.get(item.id);
    if (available === undefined) {
      throw new BadRequestException(
        `La habitación ${room.number} no tiene minibar.`,
      );
    }
    if (available < dto.quantity) {
      throw new ConflictException(
        `Existencias insuficientes de "${item.name}": quedan ${available}.`,
      );
    }

    const remaining = available - dto.quantity;
    stock.set(item.id, remaining);
    this.store.setRoomStock(room.id, stock);

    const consumption = this.store.addConsumption({
      id: `cons-${randomUUID()}`,
      reservationId: reservation.id,
      roomId: room.id,
      itemId: item.id,
      itemName: item.name,
      quantity: dto.quantity,
      unitPrice: item.unitPrice,
      total: item.unitPrice * dto.quantity,
      createdAt: new Date().toISOString(),
    });

    return { consumption, remaining, lowStock: remaining <= item.minStock };
  }

  /** Consumos del minibar de una reserva: la cuenta de recepción (RF-06) los suma. */
  getReservationCharges(reservationId: string): ReservationCharges {
    if (!this.hotel.getReservationById(reservationId)) {
      throw new NotFoundException(`No existe la reserva "${reservationId}".`);
    }
    const consumptions = this.store.getConsumptionsByReservation(reservationId);
    return {
      reservationId,
      consumptions,
      total: consumptions.reduce((sum, c) => sum + c.total, 0),
    };
  }

  // ---------- Alertas ----------

  listLowStockAlerts(): LowStockAlert[] {
    const alerts: LowStockAlert[] = [];
    const items = this.store.getItems();
    for (const room of this.hotel.getRooms()) {
      const stock = this.ensureStock(room);
      for (const item of items) {
        const quantity = stock.get(item.id);
        if (quantity !== undefined && quantity <= item.minStock) {
          alerts.push({
            roomId: room.id,
            roomNumber: room.number,
            itemId: item.id,
            itemName: item.name,
            quantity,
            minStock: item.minStock,
          });
        }
      }
    }
    return alerts;
  }

  // ---------- Internos ----------

  private requireRoom(roomId: string): Room {
    const room = this.hotel.getRoomById(roomId);
    if (!room) {
      throw new NotFoundException(`No existe la habitación "${roomId}".`);
    }
    return room;
  }

  private requireItem(itemId: string): SupplyItem {
    const item = this.store.getItemById(itemId);
    if (!item) {
      throw new NotFoundException(`No existe el artículo "${itemId}".`);
    }
    return item;
  }

  /** Dota la habitación la primera vez que se consulta. El minibar solo si su tipo lo incluye. */
  private ensureStock(room: Room): Map<string, number> {
    const existing = this.store.getRoomStock(room.id);
    if (existing) {
      return existing;
    }
    const roomType = this.hotel.getRoomTypeById(room.roomTypeId);
    const hasMinibar =
      roomType?.amenities.some((a) => a.toLowerCase() === 'minibar') ?? false;
    const initial = new Map<string, number>();
    for (const item of this.store.getItems()) {
      if (item.category === 'MINIBAR' && !hasMinibar) {
        continue;
      }
      initial.set(item.id, item.defaultStock);
    }
    this.store.setRoomStock(room.id, initial);
    return new Map(initial);
  }

  private buildLines(stock: Map<string, number>): StockLine[] {
    return this.store
      .getItems()
      .filter((item) => stock.has(item.id))
      .map((item) => this.toLine(item, stock.get(item.id) as number));
  }

  private toLine(item: SupplyItem, quantity: number): StockLine {
    return {
      itemId: item.id,
      name: item.name,
      category: item.category,
      quantity,
      minStock: item.minStock,
      unitPrice: item.unitPrice,
      lowStock: quantity <= item.minStock,
    };
  }
}
