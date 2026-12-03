import { Controller, Get, Query } from '@nestjs/common';
import { AvailabilityService } from './availability.service.js';
import type {
  AvailabilityResponse,
  MonthlyOccupancyCalendarResponse,
} from './availability.service.js';

@Controller('api/availability')
export class AvailabilityController {
  constructor(private readonly availabilityService: AvailabilityService) {}

  @Get()
  findAvailableRooms(
    @Query('checkIn') checkIn: string,
    @Query('checkOut') checkOut: string,
    @Query('guests') guests?: string,
    @Query('roomTypeId') roomTypeId?: string,
  ): AvailabilityResponse {
    const parsedGuests =
      guests !== undefined && guests !== '' ? Number(guests) : undefined;

    return this.availabilityService.findAvailableRooms({
      checkIn,
      checkOut,
      guests: parsedGuests,
      roomTypeId: roomTypeId || undefined,
    });
  }

  @Get('calendar')
  getMonthlyOccupancyCalendar(
    @Query('year') year?: string,
    @Query('month') month?: string,
  ): MonthlyOccupancyCalendarResponse {
    const now = new Date();
    const parsedYear = year ? Number(year) : now.getUTCFullYear();
    const parsedMonth = month ? Number(month) : now.getUTCMonth() + 1;

    return this.availabilityService.getMonthlyOccupancyCalendar(
      parsedYear,
      parsedMonth,
    );
  }
}
