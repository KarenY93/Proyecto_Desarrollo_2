import { Module } from '@nestjs/common';
import { HotelStoreModule } from '../common/hotel-store.module.js';
import { SuppliesController } from './supplies.controller.js';
import { SuppliesService } from './supplies.service.js';
import { SuppliesStoreService } from './supplies-store.service.js';

@Module({
  imports: [HotelStoreModule],
  controllers: [SuppliesController],
  providers: [SuppliesService, SuppliesStoreService],
  exports: [SuppliesService],
})
export class SuppliesModule {}
