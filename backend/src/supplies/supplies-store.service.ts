import { Injectable } from '@nestjs/common';
import type { MinibarConsumption, SupplyItem } from './supplies.types.js';

/**
 * Almacén en memoria de la dotación. Igual que HotelStoreService, está pensado
 * para reemplazarse por un repositorio PostgreSQL sin cambiar la lógica.
 */
@Injectable()
export class SuppliesStoreService {
  protected items: SupplyItem[] = [];
  protected stock = new Map<string, Map<string, number>>();
  protected consumptions: MinibarConsumption[] = [];

  constructor() {
    this.resetSeedData();
  }

  resetSeedData(): void {
    this.items = [
      {
        id: 'item-toalla-bano',
        name: 'Toalla de baño',
        category: 'TOALLA',
        unitPrice: 0,
        minStock: 2,
        defaultStock: 4,
      },
      {
        id: 'item-toalla-mano',
        name: 'Toalla de mano',
        category: 'TOALLA',
        unitPrice: 0,
        minStock: 2,
        defaultStock: 4,
      },
      {
        id: 'item-kit-aseo',
        name: 'Kit de aseo',
        category: 'KIT',
        unitPrice: 0,
        minStock: 2,
        defaultStock: 4,
      },
      {
        id: 'item-agua',
        name: 'Agua 600 ml',
        category: 'MINIBAR',
        unitPrice: 4000,
        minStock: 2,
        defaultStock: 6,
      },
      {
        id: 'item-gaseosa',
        name: 'Gaseosa',
        category: 'MINIBAR',
        unitPrice: 6000,
        minStock: 2,
        defaultStock: 6,
      },
      {
        id: 'item-snack',
        name: 'Snack',
        category: 'MINIBAR',
        unitPrice: 8000,
        minStock: 2,
        defaultStock: 4,
      },
      {
        id: 'item-cerveza',
        name: 'Cerveza',
        category: 'MINIBAR',
        unitPrice: 10000,
        minStock: 2,
        defaultStock: 4,
      },
    ];
    this.stock = new Map();
    this.consumptions = [];
  }

  getItems(): SupplyItem[] {
    return this.items.map((item) => ({ ...item }));
  }

  getItemById(id: string): SupplyItem | undefined {
    const found = this.items.find((item) => item.id === id);
    return found ? { ...found } : undefined;
  }

  updateItem(
    id: string,
    patch: Partial<Pick<SupplyItem, 'minStock' | 'unitPrice'>>,
  ): SupplyItem | undefined {
    const index = this.items.findIndex((item) => item.id === id);
    if (index === -1) {
      return undefined;
    }
    this.items[index] = { ...this.items[index], ...patch };
    return { ...this.items[index] };
  }

  getRoomStock(roomId: string): Map<string, number> | undefined {
    const found = this.stock.get(roomId);
    return found ? new Map(found) : undefined;
  }

  setRoomStock(roomId: string, roomStock: Map<string, number>): void {
    this.stock.set(roomId, new Map(roomStock));
  }

  addConsumption(consumption: MinibarConsumption): MinibarConsumption {
    this.consumptions.push({ ...consumption });
    return { ...consumption };
  }

  getConsumptionsByReservation(reservationId: string): MinibarConsumption[] {
    return this.consumptions
      .filter((c) => c.reservationId === reservationId)
      .map((c) => ({ ...c }));
  }
}
