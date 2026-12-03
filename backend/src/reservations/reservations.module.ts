import { Module } from '@nestjs/common';
import { ReservationsController } from './reservations.controller.js';
import { ReservationsService } from './reservations.service.js';
import { RoomLockManager } from './room-lock.manager.js';

@Module({
  controllers: [ReservationsController],
  providers: [ReservationsService, RoomLockManager],
  exports: [ReservationsService],
})
export class ReservationsModule {}
