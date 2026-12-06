import { describe, expect, it } from 'vitest';
import { SuppliesStoreService } from './supplies-store.service.js';

describe('SuppliesStoreService', () => {
  it('devuelve undefined para artículos o habitaciones inexistentes', () => {
    const store = new SuppliesStoreService();
    expect(store.getItemById('nada')).toBeUndefined();
    expect(store.updateItem('nada', { minStock: 1 })).toBeUndefined();
    expect(store.getRoomStock('room-1')).toBeUndefined();
  });

  it('guarda copias de las existencias', () => {
    const store = new SuppliesStoreService();
    const stock = new Map([['item-agua', 5]]);
    store.setRoomStock('room-1', stock);
    stock.set('item-agua', 99);
    expect(store.getRoomStock('room-1')?.get('item-agua')).toBe(5);
  });

  it('restablece la semilla y borra consumos y existencias', () => {
    const store = new SuppliesStoreService();
    store.setRoomStock('room-1', new Map([['item-agua', 5]]));
    store.updateItem('item-agua', { unitPrice: 1 });
    store.resetSeedData();
    expect(store.getRoomStock('room-1')).toBeUndefined();
    expect(store.getItemById('item-agua')?.unitPrice).toBe(4000);
  });
});
