import { Inject, Injectable, Optional } from '@nestjs/common';
import { SuppliesStoreService } from '../supplies/supplies-store.service.js';
import type {
  MinibarConsumption,
  SupplyItem,
} from '../supplies/supplies.types.js';
import { PersistenceService } from './persistence.service.js';
import type { SqlStatement } from './persistence.service.js';
import {
  insertConsumption,
  replaceRoomStock,
  upsertSupplyItem,
} from './persistence.sql.js';
import type { SuppliesSnapshot } from './persistence.sql.js';

@Injectable()
export class PersistentSuppliesStoreService extends SuppliesStoreService {
  constructor(
    @Optional()
    @Inject(PersistenceService)
    private readonly persistence?: PersistenceService,
  ) {
    super();
  }

  override updateItem(
    id: string,
    patch: Partial<Pick<SupplyItem, 'minStock' | 'unitPrice'>>,
  ): SupplyItem | undefined {
    const updated = super.updateItem(id, patch);
    if (updated) {
      this.save([upsertSupplyItem(updated)]);
    }
    return updated;
  }

  override setRoomStock(roomId: string, roomStock: Map<string, number>): void {
    super.setRoomStock(roomId, roomStock);
    this.save(replaceRoomStock(roomId, roomStock));
  }

  override addConsumption(consumption: MinibarConsumption): MinibarConsumption {
    const saved = super.addConsumption(consumption);
    this.save([insertConsumption(saved)]);
    return saved;
  }

  loadSnapshot(snapshot: SuppliesSnapshot): void {
    this.items = snapshot.items;
    this.stock = snapshot.stock;
    this.consumptions = snapshot.consumptions;
  }

  exportSnapshot(): SuppliesSnapshot {
    const stock = new Map<string, Map<string, number>>();
    for (const [roomId, entries] of this.stock) {
      stock.set(roomId, new Map(entries));
    }
    return {
      items: this.getItems(),
      stock,
      consumptions: this.consumptions.map((c) => ({ ...c })),
    };
  }

  private save(statements: SqlStatement[]): void {
    this.persistence?.enqueue(statements);
  }
}
