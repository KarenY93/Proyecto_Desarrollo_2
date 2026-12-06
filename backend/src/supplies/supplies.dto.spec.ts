import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import {
  parseMinibarConsumption,
  parseRestock,
  parseUpdateSupplyItem,
} from './supplies.dto.js';

describe('validación de entradas (supplies.dto)', () => {
  it('acepta actualizaciones parciales de artículos', () => {
    expect(parseUpdateSupplyItem({ minStock: 3 })).toEqual({ minStock: 3 });
    expect(parseUpdateSupplyItem({ unitPrice: 1500.5 })).toEqual({
      unitPrice: 1500.5,
    });
    expect(parseUpdateSupplyItem({ minStock: 0, unitPrice: 0 })).toEqual({
      minStock: 0,
      unitPrice: 0,
    });
  });

  it('rechaza actualizaciones inválidas', () => {
    expect(() => parseUpdateSupplyItem(null)).toThrow(BadRequestException);
    expect(() => parseUpdateSupplyItem([])).toThrow(BadRequestException);
    expect(() => parseUpdateSupplyItem({})).toThrow(BadRequestException);
    expect(() => parseUpdateSupplyItem({ minStock: 1.5 })).toThrow(
      BadRequestException,
    );
    expect(() => parseUpdateSupplyItem({ unitPrice: -1 })).toThrow(
      BadRequestException,
    );
    expect(() => parseUpdateSupplyItem({ unitPrice: 'caro' })).toThrow(
      BadRequestException,
    );
  });

  it('valida la reposición', () => {
    expect(parseRestock({ itemId: ' item-agua ', quantity: 3 })).toEqual({
      itemId: 'item-agua',
      quantity: 3,
    });
    expect(() => parseRestock({ quantity: 3 })).toThrow(BadRequestException);
    expect(() => parseRestock({ itemId: 'item-agua' })).toThrow(
      BadRequestException,
    );
    expect(() => parseRestock({ itemId: 'item-agua', quantity: 0 })).toThrow(
      BadRequestException,
    );
  });

  it('valida el consumo del minibar', () => {
    expect(
      parseMinibarConsumption({
        itemId: 'item-agua',
        reservationId: 'res-1',
        quantity: 1,
      }),
    ).toEqual({ itemId: 'item-agua', reservationId: 'res-1', quantity: 1 });
    expect(() =>
      parseMinibarConsumption({ itemId: 'item-agua', quantity: 1 }),
    ).toThrow(BadRequestException);
    expect(() =>
      parseMinibarConsumption({
        itemId: 'item-agua',
        reservationId: 'res-1',
        quantity: 'a',
      }),
    ).toThrow(BadRequestException);
  });
});
