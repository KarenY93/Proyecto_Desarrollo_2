import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HotelStoreService } from '../common/hotel-store.service.js';
import { SuppliesStoreService } from '../supplies/supplies-store.service.js';
import { SEEDS_DIR } from './database.config.js';

const seed = readFileSync(join(SEEDS_DIR, '001_datos_semilla.sql'), 'utf-8');

function idsStartingWith(prefix: string): string[] {
  return [...seed.matchAll(new RegExp(`\\('(${prefix}[a-z0-9-]+)'`, 'g'))].map(
    (m) => m[1],
  );
}

/** Evita que la semilla SQL se desincronice de la semilla en memoria (RF-08). */
describe('semilla SQL vs. semilla en memoria', () => {
  const hotel = new HotelStoreService();

  it('tiene 3 tipos y 15 habitaciones', () => {
    expect(idsStartingWith('type-')).toHaveLength(3);
    expect(idsStartingWith('room-')).toHaveLength(15);
  });

  it('los tipos coinciden en id', () => {
    expect(idsStartingWith('type-').sort()).toEqual(
      hotel
        .getRoomTypes()
        .map((t) => t.id)
        .sort(),
    );
  });

  it('las habitaciones coinciden en id, número, piso, tipo y estado', () => {
    for (const room of hotel.getRooms()) {
      const row = `('${room.id}', '${room.number}', ${room.floor}, '${room.roomTypeId}', '${room.status}')`;
      expect(seed).toContain(row);
    }
  });

  it('las tarifas y capacidades coinciden', () => {
    for (const type of hotel.getRoomTypes()) {
      expect(seed).toContain(`${type.capacity}, ${type.baseRate},`);
    }
  });

  it('los artículos de dotación coinciden en id', () => {
    const items = new SuppliesStoreService().getItems();
    expect(idsStartingWith('item-').sort()).toEqual(
      items.map((i) => i.id).sort(),
    );
    for (const item of items) {
      expect(seed).toContain(
        `'${item.id}', '${item.name}', '${item.category}', ${item.unitPrice}, ${item.minStock}, ${item.defaultStock}`,
      );
    }
  });
});
