import { beforeEach, describe, expect, it } from 'vitest';
import { HotelStoreService } from '../common/hotel-store.service.js';
import { AvailabilityController } from './availability.controller.js';
import { AvailabilityService } from './availability.service.js';

describe('AvailabilityController (RF-02)', () => {
  let controller: AvailabilityController;

  beforeEach(() => {
    const store = new HotelStoreService();
    const service = new AvailabilityService(store);
    controller = new AvailabilityController(service);
  });

  it('returns available rooms for a valid date range', () => {
    const result = controller.findAvailableRooms(
      '2026-12-10',
      '2026-12-12',
      '2',
      'type-estandar',
    );
    expect(result.nights).toBe(2);
    expect(result.totalAvailable).toBe(4);
  });

  it('returns monthly occupancy calendar for explicit and default year/month', () => {
    const explicit = controller.getMonthlyOccupancyCalendar('2026', '12');
    expect(explicit.year).toBe(2026);
    expect(explicit.month).toBe(12);
    expect(explicit.daysInMonth).toBe(31);

    const fallback = controller.getMonthlyOccupancyCalendar();
    expect(fallback.totalRooms).toBe(15);
  });
});
