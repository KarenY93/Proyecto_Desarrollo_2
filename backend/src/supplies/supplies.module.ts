import { Module } from '@nestjs/common';
import { HotelStoreModule } from '../common/hotel-store.module.js';
import { PersistentSuppliesStoreService } from '../persistence/persistent-supplies-store.service.js';
import { SuppliesController } from './supplies.controller.js';
import { SuppliesService } from './supplies.service.js';
import { SuppliesStoreService } from './supplies-store.service.js';

@Module({
  imports: [HotelStoreModule],
  controllers: [SuppliesController],
  providers: [
    SuppliesService,
    PersistentSuppliesStoreService,
    {
      provide: SuppliesStoreService,
      useExisting: PersistentSuppliesStoreService,
    },
  ],
  exports: [SuppliesService, PersistentSuppliesStoreService],
})
export class SuppliesModule {}