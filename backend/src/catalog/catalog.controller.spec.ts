import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { AvailabilityService } from '../availability/availability.service.js';
import { HotelStoreService } from '../common/hotel-store.service.js';
import { CatalogController } from './catalog.controller.js';
import { CatalogService } from './catalog.service.js';

describe('CatalogController', () => {
  const store = new HotelStoreService();
  const controller = new CatalogController(
    new CatalogService(store, new AvailabilityService(store)),
  );

  it('lista sin filtros', () => {
    expect(controller.list()).toHaveLength(3);
  });

  it('convierte los parámetros de texto en filtros', () => {
    const items = controller.list(
      undefined,
      undefined,
      '5',
      undefined,
      '400000',
      '500000',
    );
    expect(items.map((i) => i.id)).toEqual(['type-suite-bahia']);
  });

  it('ignora parámetros vacíos', () => {
    expect(controller.list('', '', '', '', '', '')).toHaveLength(3);
  });

  it('filtra por fechas', () => {
    const items = controller.list('2026-12-10', '2026-12-12');
    expect(items).toHaveLength(3);
    expect(items[0].availableRooms).toBeGreaterThan(0);
  });

  it('rechaza valores no numéricos', () => {
    expect(() => controller.list(undefined, undefined, 'abc')).toThrow(
      BadRequestException,
    );
  });

  it('devuelve el detalle de un tipo', () => {
    expect(controller.detail('type-estandar').name).toBe('Estándar');
  });
});