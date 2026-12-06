import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import type { CatalogItem } from './catalog.service.js';
import { CatalogService } from './catalog.service.js';

function toNumber(value?: string): number | undefined {
  return value !== undefined && value !== '' ? Number(value) : undefined;
}

@Controller('api/catalog')
export class CatalogController {
  constructor(
    @Inject(CatalogService) private readonly catalog: CatalogService,
  ) {}

  @Get('room-types')
  list(
    @Query('checkIn') checkIn?: string,
    @Query('checkOut') checkOut?: string,
    @Query('guests') guests?: string,
    @Query('roomTypeId') roomTypeId?: string,
    @Query('minPrice') minPrice?: string,
    @Query('maxPrice') maxPrice?: string,
  ): CatalogItem[] {
    return this.catalog.list({
      checkIn: checkIn || undefined,
      checkOut: checkOut || undefined,
      guests: toNumber(guests),
      roomTypeId: roomTypeId || undefined,
      minPrice: toNumber(minPrice),
      maxPrice: toNumber(maxPrice),
    });
  }

  @Get('room-types/:id')
  detail(@Param('id') id: string): CatalogItem {
    return this.catalog.getRoomType(id);
  }
}