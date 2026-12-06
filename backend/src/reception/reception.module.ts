import { Module } from '@nestjs/common';
import { HotelStoreModule } from '../common/hotel-store.module.js';
import { ReservationsModule } from '../reservations/reservations.module.js';
import { SuppliesModule } from '../supplies/supplies.module.js';
import { ReceptionController } from './reception.controller.js';
import { ReceptionService } from './reception.service.js';

@Module({
  imports: [HotelStoreModule, ReservationsModule, SuppliesModule],
  controllers: [ReceptionController],
  providers: [ReceptionService],
  exports: [ReceptionService],
})
export class ReceptionModule {}
