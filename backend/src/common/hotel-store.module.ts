import { Global, Module } from '@nestjs/common';
import { PersistentHotelStoreService } from '../persistence/persistent-hotel-store.service.js';
import { HotelStoreService } from './hotel-store.service.js';

@Global()
@Module({
  providers: [
    PersistentHotelStoreService,
    { provide: HotelStoreService, useExisting: PersistentHotelStoreService },
  ],
  exports: [HotelStoreService, PersistentHotelStoreService],
})
export class HotelStoreModule {}