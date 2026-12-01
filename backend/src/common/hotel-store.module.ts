import { Global, Module } from '@nestjs/common';
import { HotelStoreService } from './hotel-store.service.js';

@Global()
@Module({
  providers: [HotelStoreService],
  exports: [HotelStoreService],
})
export class HotelStoreModule {}
