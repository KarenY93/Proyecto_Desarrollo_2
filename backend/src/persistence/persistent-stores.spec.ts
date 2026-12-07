import { describe, expect, it } from 'vitest';
import type { Reservation } from '../common/hotel.types.js';
import type {
  PersistenceService,
  SqlStatement,
} from './persistence.service.js';
import { PersistentHotelStoreService } from './persistent-hotel-store.service.js';
import { PersistentSuppliesStoreService } from './persistent-supplies-store.service.js';

class Recorder {
  readonly batches: SqlStatement[][] = [];
  enqueue(statements: SqlStatement[]): void {
    this.batches.push(statements);
  }
}

function reservation(overrides: Partial<Reservation> = {}): Reservation {
  return {
    id: 'res-1',
    code: 'HB-2026-ABC123',
    roomId: 'room-201',
    guestName: 'Ana',
    guestEmail: 'ana@test.com',
    guests: 2,
    checkIn: '2026-12-10',
    checkOut: '2026-12-12',
    nights: 2,
    baseRate: 280000,
    highSeasonSurcharge: 0,
    totalAmount: 560000,
    status: 'CONFIRMADA',
    cancellationFee: 0,
    createdAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('PersistentHotelStoreService', () => {
  function build() {
    const recorder = new Recorder();
    const store = new PersistentHotelStoreService(
      recorder as unknown as PersistenceService,
    );
    return { recorder, store };
  }

  it('guarda cada reserva nueva y sus cambios', () => {
    const { recorder, store } = build();
    store.addReservation(reservation());
    expect(recorder.batches).toHaveLength(1);
    expect(recorder.batches[0][0].text).toContain('INSERT INTO reservations');
    expect(recorder.batches[0][0].values[0]).toBe('res-1');

    store.updateReservation('res-1', {
      status: 'CANCELADA',
      cancelledAt: '2026-12-02T00:00:00.000Z',
    });
    expect(recorder.batches).toHaveLength(2);
    expect(recorder.batches[1][0].values[12]).toBe('CANCELADA');
    expect(recorder.batches[1][0].values[15]).toBe('2026-12-02T00:00:00.000Z');

    expect(store.updateReservation('nada', {})).toBeUndefined();
    expect(recorder.batches).toHaveLength(2);
  });

  it('guarda altas, cambios y bajas de tipos y habitaciones', () => {
    const { recorder, store } = build();
    store.addRoomType({
      id: 'type-x',
      name: 'X',
      description: 'd',
      capacity: 1,
      baseRate: 100,
      amenities: [],
    });
    store.updateRoomType('type-x', { baseRate: 200 });
    store.addRoom({
      id: 'room-999',
      number: '999',
      floor: 9,
      roomTypeId: 'type-x',
      status: 'DISPONIBLE',
    });
    store.updateRoom('room-999', { status: 'OCUPADA' });
    expect(store.deleteRoom('room-999')).toBe(true);
    expect(store.deleteRoomType('type-x')).toBe(true);

    expect(recorder.batches.map((b) => b[0].text.split('\n')[0])).toEqual([
      expect.stringContaining('INSERT INTO room_types'),
      expect.stringContaining('INSERT INTO room_types'),
      expect.stringContaining('INSERT INTO rooms'),
      expect.stringContaining('INSERT INTO rooms'),
      'DELETE FROM rooms WHERE id = $1',
      'DELETE FROM room_types WHERE id = $1',
    ]);
    expect(recorder.batches[0][0].values[6]).toEqual([]);
  });

  it('no guarda nada cuando la operación no encuentra el registro', () => {
    const { recorder, store } = build();
    expect(store.updateRoomType('nada', {})).toBeUndefined();
    expect(store.updateRoom('nada', {})).toBeUndefined();
    expect(store.deleteRoomType('nada')).toBe(false);
    expect(store.deleteRoom('nada')).toBe(false);
    expect(recorder.batches).toHaveLength(0);
  });

  it('funciona igual sin persistencia', () => {
    const store = new PersistentHotelStoreService();
    store.addReservation(reservation());
    expect(store.getReservations()).toHaveLength(1);
  });

  it('carga y exporta instantáneas sin compartir referencias', () => {
    const { store } = build();
    store.loadSnapshot({
      roomTypes: [],
      rooms: [],
      reservations: [reservation()],
    });
    expect(store.getRoomTypes()).toHaveLength(0);
    const snapshot = store.exportSnapshot();
    snapshot.reservations.pop();
    expect(store.getReservations()).toHaveLength(1);
  });
});

describe('PersistentSuppliesStoreService', () => {
  function build() {
    const recorder = new Recorder();
    const store = new PersistentSuppliesStoreService(
      recorder as unknown as PersistenceService,
    );
    return { recorder, store };
  }

  it('guarda cambios de artículos y no guarda si no existen', () => {
    const { recorder, store } = build();
    expect(store.updateItem('nada', { minStock: 1 })).toBeUndefined();
    expect(recorder.batches).toHaveLength(0);
    store.updateItem('item-agua', { unitPrice: 5000 });
    expect(recorder.batches[0][0].text).toContain('INSERT INTO supply_items');
    expect(recorder.batches[0][0].values[3]).toBe(5000);
  });

  it('reemplaza las existencias de una habitación', () => {
    const { recorder, store } = build();
    store.setRoomStock(
      'room-1',
      new Map([
        ['item-agua', 6],
        ['item-snack', 4],
      ]),
    );
    const [batch] = recorder.batches;
    expect(batch).toHaveLength(3);
    expect(batch[0].text).toBe('DELETE FROM room_stock WHERE room_id = $1');
    expect(batch[1].values).toEqual(['room-1', 'item-agua', 6]);
  });

  it('guarda los consumos del minibar', () => {
    const { recorder, store } = build();
    store.addConsumption({
      id: 'c1',
      reservationId: 'res-1',
      roomId: 'room-1',
      itemId: 'item-agua',
      itemName: 'Agua 600 ml',
      quantity: 2,
      unitPrice: 4000,
      total: 8000,
      createdAt: '2026-12-10T10:00:00.000Z',
    });
    expect(recorder.batches[0][0].text).toContain(
      'INSERT INTO minibar_consumptions',
    );
    expect(store.getConsumptionsByReservation('res-1')).toHaveLength(1);
  });

  it('funciona sin persistencia y exporta una copia de todo el estado', () => {
    const store = new PersistentSuppliesStoreService();
    store.setRoomStock('room-1', new Map([['item-agua', 6]]));
    const snapshot = store.exportSnapshot();
    expect(snapshot.items).toHaveLength(7);
    expect(snapshot.stock.get('room-1')?.get('item-agua')).toBe(6);
    snapshot.stock.get('room-1')?.set('item-agua', 0);
    expect(store.getRoomStock('room-1')?.get('item-agua')).toBe(6);
  });

  it('carga una instantánea', () => {
    const { store } = build();
    store.loadSnapshot({ items: [], stock: new Map(), consumptions: [] });
    expect(store.getItems()).toHaveLength(0);
  });
});
