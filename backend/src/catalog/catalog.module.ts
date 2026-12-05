import { Module } from '@nestjs/common';
import { AvailabilityModule } from '../availability/availability.module.js';
import { HotelStoreModule } from '../common/hotel-store.module.js';
import { CatalogController } from './catalog.controller.js';
import { CatalogService } from './catalog.service.js';

@Module({
  imports: [HotelStoreModule, AvailabilityModule],
  controllers: [CatalogController],
  providers: [CatalogService],
  exports: [CatalogService],
})
export class CatalogModule {}