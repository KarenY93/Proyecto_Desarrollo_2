import { describe, expect, it } from 'vitest';
import type {
  PersistenceService,
  SqlStatement,
} from './persistence.service.js';
import type { Row } from './persistence.sql.js';
import { PersistentHotelStoreService } from './persistent-hotel-store.service.js';
import { PersistentSuppliesStoreService } from './persistent-supplies-store.service.js';
import { StorageLoaderService } from './storage-loader.service.js';

class FakePersistence {
  enabled = true;
  flushes = 0;
  readonly batches: SqlStatement[][] = [];

  constructor(
    private readonly tables: Record<string, Row[]> = {},
    private readonly failure?: Error,
  ) {}

  query(text: string): Promise<Row[]> {
    if (this.failure) {
      return Promise.reject(this.failure);
    }
    const table = /FROM (\w+)/.exec(text)?.[1] ?? '';
    return Promise.resolve(this.tables[table] ?? []);
  }

  enqueue(statements: SqlStatement[]): void {
    this.batches.push(statements);
  }

  flush(): Promise<void> {
    this.flushes += 1;
    return Promise.resolve();
  }
}

function build(fake: FakePersistence) {
  const hotel = new PersistentHotelStoreService();
  const supplies = new PersistentSuppliesStoreService();
  const loader = new StorageLoaderService(
    fake as unknown as PersistenceService,
    hotel,
    supplies,
  );
  return { hotel, supplies, loader };
}

const reservationRow = (overrides: Row): Row => ({
  id: 'res-1',
  code: 'HB-1',
  room_id: 'room-1',
  guest_name: 'Ana',
  guest_email: 'a@t.com',
  guests: 2,
  check_in: '2026-12-10',
  check_out: '2026-12-12',
  nights: 2,
  base_rate: 100000,
  high_season_surcharge: 0,
  total_amount: 200000,
  status: 'CONFIRMADA',
  cancellation_fee: 0,
  created_at: new Date('2026-12-01T00:00:00.000Z'),
  cancelled_at: null,
  ...overrides,
});

const tables: Record<string, Row[]> = {
  room_types: [
    {
      id: 'type-x',
      name: 'X',
      description: 'd',
      capacity: 2,
      base_rate: 100000,
      amenities: ['Wi-Fi'],
      image_urls: ['/a.jpg'],
    },
  ],
  rooms: [
    {
      id: 'room-1',
      number: '1',
      floor: 1,
      room_type_id: 'type-x',
      status: 'DISPONIBLE',
    },
    {
      id: 'room-2',
      number: '2',
      floor: 1,
      room_type_id: 'type-x',
      status: 'OCUPADA',
    },
  ],
  reservations: [
    reservationRow({
      id: 'res-1',
      status: 'CANCELADA',
      cancellation_fee: 100000,
      cancelled_at: new Date('2026-12-02T00:00:00.000Z'),
    }),
    reservationRow({
      id: 'res-2',
      code: 'HB-2',
      created_at: '2026-12-03T00:00:00.000Z',
    }),
  ],
  supply_items: [
    {
      id: 'item-a',
      name: 'A',
      category: 'MINIBAR',
      unit_price: 4000,
      min_stock: 2,
      default_stock: 6,
    },
    {
      id: 'item-b',
      name: 'B',
      category: 'KIT',
      unit_price: 0,
      min_stock: 2,
      default_stock: 4,
    },
  ],
  room_stock: [
    { room_id: 'room-1', item_id: 'item-a', quantity: 3 },
    { room_id: 'room-1', item_id: 'item-b', quantity: 1 },
    { room_id: 'room-2', item_id: 'item-a', quantity: 5 },
  ],
  minibar_consumptions: [
    {
      id: 'c1',
      reservation_id: 'res-2',
      room_id: 'room-1',
      item_id: 'item-a',
      item_name: 'A',
      quantity: 1,
      unit_price: 4000,
      total: 4000,
      created_at: new Date('2026-12-04T00:00:00.000Z'),
    },
  ],
};

describe('StorageLoaderService', () => {
  it('sin base de datos no consulta ni guarda nada', async () => {
    const fake = new FakePersistence();
    fake.enabled = false;
    const { loader } = build(fake);
    await loader.onModuleInit();
    expect(fake.batches).toHaveLength(0);
  });

  it('con la base vacía la siembra con la semilla en memoria', async () => {
    const fake = new FakePersistence();
    const { hotel, loader } = build(fake);
    await loader.onModuleInit();
    expect(fake.batches).toHaveLength(2);
    expect(fake.batches[0]).toHaveLength(18); // 3 tipos + 15 habitaciones
    expect(fake.batches[1]).toHaveLength(7); // artículos de dotación
    expect(fake.flushes).toBe(2);
    expect(hotel.getRooms()).toHaveLength(15);
  });

  it('siembra solo la dotación si la base ya tiene habitaciones', async () => {
    const fake = new FakePersistence({
      room_types: tables.room_types,
      rooms: tables.rooms,
    });
    const { loader } = build(fake);
    await loader.onModuleInit();
    expect(fake.batches).toHaveLength(1);
    expect(fake.batches[0]).toHaveLength(7);
  });

  it('con datos en la base los carga en los almacenes', async () => {
    const fake = new FakePersistence(tables);
    const { hotel, supplies, loader } = build(fake);
    await loader.onModuleInit();

    expect(fake.batches).toHaveLength(0);
    expect(hotel.getRoomTypes()).toEqual([
      {
        id: 'type-x',
        name: 'X',
        description: 'd',
        capacity: 2,
        baseRate: 100000,
        amenities: ['Wi-Fi'],
        imageUrls: ['/a.jpg'],
      },
    ]);
    expect(hotel.getRooms().map((r) => r.status)).toEqual([
      'DISPONIBLE',
      'OCUPADA',
    ]);

    const cancelled = hotel.getReservationById('res-1');
    expect(cancelled?.createdAt).toBe('2026-12-01T00:00:00.000Z');
    expect(cancelled?.cancelledAt).toBe('2026-12-02T00:00:00.000Z');
    const active = hotel.getReservationById('res-2');
    expect(active?.createdAt).toBe('2026-12-03T00:00:00.000Z');
    expect(active).not.toHaveProperty('cancelledAt');

    expect(supplies.getItems().map((i) => i.id)).toEqual(['item-a', 'item-b']);
    expect(supplies.getRoomStock('room-1')).toEqual(
      new Map([
        ['item-a', 3],
        ['item-b', 1],
      ]),
    );
    expect(supplies.getRoomStock('room-2')).toEqual(new Map([['item-a', 5]]));
    const consumptions = supplies.getConsumptionsByReservation('res-2');
    expect(consumptions).toHaveLength(1);
    expect(consumptions[0].createdAt).toBe('2026-12-04T00:00:00.000Z');
  });

  it('si la base no está migrada falla con un mensaje claro', async () => {
    const fake = new FakePersistence(
      {},
      new Error('relation "room_types" does not exist'),
    );
    const { loader } = build(fake);
    await expect(loader.onModuleInit()).rejects.toThrow(/db:migrate/);
  });
});
