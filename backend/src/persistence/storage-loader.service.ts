import { Inject, Injectable, Logger } from '@nestjs/common';
import type { OnModuleInit } from '@nestjs/common';
import { PersistenceService } from './persistence.service.js';
import {
  SELECT_CONSUMPTIONS,
  SELECT_RESERVATIONS,
  SELECT_ROOMS,
  SELECT_ROOM_STOCK,
  SELECT_ROOM_TYPES,
  SELECT_SUPPLY_ITEMS,
  hotelSeedStatements,
  suppliesSeedStatements,
  toConsumption,
  toReservation,
  toRoom,
  toRoomType,
  toSupplyItem,
} from './persistence.sql.js';
import { PersistentHotelStoreService } from './persistent-hotel-store.service.js';
import { PersistentSuppliesStoreService } from './persistent-supplies-store.service.js';

/**
 * Al arrancar carga los almacenes desde PostgreSQL. Si la base está vacía,
 * la siembra con la semilla en memoria (es la misma que la semilla SQL).
 */
@Injectable()
export class StorageLoaderService implements OnModuleInit {
  private readonly logger = new Logger(StorageLoaderService.name);

  constructor(
    @Inject(PersistenceService)
    private readonly persistence: PersistenceService,
    @Inject(PersistentHotelStoreService)
    private readonly hotel: PersistentHotelStoreService,
    @Inject(PersistentSuppliesStoreService)
    private readonly supplies: PersistentSuppliesStoreService,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.persistence.enabled) {
      this.logger.log(
        'DATABASE_URL no está definida: los datos viven solo en memoria.',
      );
      return;
    }
    try {
      await this.loadHotel();
      await this.loadSupplies();
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(
        `No se pudo cargar la base de datos (¿ejecutaste "npm run db:migrate"?): ${detail}`,
        { cause: error },
      );
    }
  }

  private async loadHotel(): Promise<void> {
    const roomTypes = await this.persistence.query(SELECT_ROOM_TYPES);
    if (roomTypes.length === 0) {
      this.persistence.enqueue(
        hotelSeedStatements(this.hotel.exportSnapshot()),
      );
      await this.persistence.flush();
      this.logger.log(
        'Base de datos vacía: se cargó la semilla de habitaciones.',
      );
      return;
    }
    const rooms = await this.persistence.query(SELECT_ROOMS);
    const reservations = await this.persistence.query(SELECT_RESERVATIONS);
    this.hotel.loadSnapshot({
      roomTypes: roomTypes.map(toRoomType),
      rooms: rooms.map(toRoom),
      reservations: reservations.map(toReservation),
    });
    this.logger.log(
      `Datos cargados desde PostgreSQL: ${roomTypes.length} tipos, ${rooms.length} habitaciones y ${reservations.length} reservas.`,
    );
  }

  private async loadSupplies(): Promise<void> {
    const items = await this.persistence.query(SELECT_SUPPLY_ITEMS);
    if (items.length === 0) {
      this.persistence.enqueue(
        suppliesSeedStatements(this.supplies.exportSnapshot()),
      );
      await this.persistence.flush();
      this.logger.log('Base de datos vacía: se cargó la dotación base.');
      return;
    }
    const stockRows = await this.persistence.query(SELECT_ROOM_STOCK);
    const consumptions = await this.persistence.query(SELECT_CONSUMPTIONS);

    const stock = new Map<string, Map<string, number>>();
    for (const row of stockRows) {
      const roomId = String(row['room_id']);
      const roomStock = stock.get(roomId) ?? new Map<string, number>();
      roomStock.set(String(row['item_id']), Number(row['quantity']));
      stock.set(roomId, roomStock);
    }

    this.supplies.loadSnapshot({
      items: items.map(toSupplyItem),
      stock,
      consumptions: consumptions.map(toConsumption),
    });
    this.logger.log(
      `Dotación cargada desde PostgreSQL: ${items.length} artículos y ${consumptions.length} consumos.`,
    );
  }
}
