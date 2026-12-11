import { Module } from '@nestjs/common';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { AvailabilityModule } from './availability/availability.module.js';
import { HotelStoreModule } from './common/hotel-store.module.js';
import { ReservationsModule } from './reservations/reservations.module.js';
import { OpsModule } from './ops/ops.module.js';
import { InventoryModule } from './inventory/inventory.module.js';
import { SuppliesModule } from './supplies/supplies.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { ReceptionModule } from './reception/reception.module.js';
import { PersistenceModule } from './persistence/persistence.module.js';
import { StorageLoaderService } from './persistence/storage-loader.service.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'backend',
    }),
    HotelStoreModule,
    AuthModule,
    AvailabilityModule,
    ReservationsModule,
    OpsModule,
    InventoryModule,
    SuppliesModule,
    CatalogModule,
    ReceptionModule,
    PersistenceModule,
  ],
  controllers: [AppController],
  providers: [AppService, StorageLoaderService],
})
export class AppModule {}
